#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
打包发布包：把可运行的项目（模块版源码 + 资源 + 文档 + 本地服务）打成一个 zip。
清单与版本号来自 conf/build.json。

    python tools/build_dist.py              # 用 conf/build.json 里的 version
    python tools/build_dist.py 1.4.1        # 临时覆盖版本号

解压后：python server/serve.py  →  http://localhost:8080
"""
import fnmatch
import hashlib
import io
import json
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.path.join(ROOT, 'dist')
CONF_PATH = os.path.join(ROOT, 'conf', 'build.json')


def load_conf():
    with io.open(CONF_PATH, 'r', encoding='utf-8') as f:
        return json.load(f)


def walk(entry, exclude_names, exclude_globs):
    p = os.path.join(ROOT, entry)
    if os.path.isfile(p):
        yield entry
        return
    if not os.path.isdir(p):
        print('skip (not found): %s' % entry)
        return
    for base, dirs, files in os.walk(p):
        dirs[:] = sorted(d for d in dirs if d not in exclude_names and not d.startswith('.'))
        for fn in sorted(files):
            if fn in exclude_names:
                continue
            if any(fnmatch.fnmatch(fn, g) for g in exclude_globs):
                continue
            rel = os.path.relpath(os.path.join(base, fn), ROOT).replace('\\', '/')
            yield rel


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 16), b''):
            h.update(chunk)
    return h.hexdigest()


def main():
    conf = load_conf()
    ver = sys.argv[1] if len(sys.argv) > 1 else conf.get('version', '0.0.0')
    name = conf.get('name', 'subway-surfers-3d')
    exclude_names = set(conf.get('exclude_names', []))
    exclude_globs = conf.get('exclude_globs', [])
    os.makedirs(DIST, exist_ok=True)

    files = []
    for entry in conf.get('include', []):
        files.extend(walk(entry, exclude_names, exclude_globs))

    zip_path = os.path.join(DIST, '%s-v%s.zip' % (name, ver))
    prefix = name + '/'
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for rel in files:
            z.write(os.path.join(ROOT, rel), prefix + rel)
        # 附一份文件清单，方便核对发布内容
        manifest = '\n'.join('%s  %s' % (sha256(os.path.join(ROOT, r))[:12], r) for r in files)
        z.writestr(prefix + 'MANIFEST.txt', manifest + '\n')

    print('version: %s' % ver)
    print('files  : %d' % len(files))
    print('zip    : %s  (%.0f KB, sha256 %s)' % (
        zip_path, os.path.getsize(zip_path) / 1024, sha256(zip_path)[:16]))


if __name__ == '__main__':
    main()
