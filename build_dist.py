#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
打包 dist/：把 index.html 引用的外部 js 全部内联，产出一个双击即玩的自包含 html，
再连同源文件打一个 zip。

    python build_dist.py 1.2.0
"""
import io
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, 'dist')


def read(p):
    with io.open(p, 'r', encoding='utf-8', newline='') as f:
        return f.read().replace('\r\n', '\n')


def write(p, s):
    with io.open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(s.replace('\n', '\r\n'))


def main():
    ver = sys.argv[1] if len(sys.argv) > 1 else '1.2.0'
    os.makedirs(DIST, exist_ok=True)

    html = read(os.path.join(ROOT, 'index.html'))

    # <script src="./x.js"></script> -> 内联
    def inline(m):
        src = m.group(1)
        code = read(os.path.join(ROOT, src.lstrip('./')))
        # 代码里出现 </script> 会提前闭合标签，转义掉
        code = code.replace('</script>', '<\\/script>')
        return '<script>\n' + code + '\n</script>'

    out = re.sub(r'<script src="\./([^"]+)"\s*></script>', inline, html)
    left = re.findall(r'<script src="[^"]+"', out)
    if left:
        raise SystemExit('还有没内联的 script: %s' % left)

    single = os.path.join(DIST, 'subway-surfers-3d-v%s.html' % ver)
    write(single, out)

    zip_path = os.path.join(DIST, 'subway-surfers-3d-v%s.zip' % ver)
    files = ['index.html', 'game.js', 'three.min.js', 'README.md',
             'docs/requirements.md', 'docs/design.md',
             'docs/images/menu.png', 'docs/images/gameplay.png',
             'docs/images/shop.png', 'docs/images/chars.png']
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in files:
            p = os.path.join(ROOT, name)
            if os.path.exists(p):
                z.write(p, 'subway-surfers-3d/' + name)
            else:
                print('skip (not found): %s' % name)

    print('single: %s  (%.0f KB)' % (single, os.path.getsize(single) / 1024))
    print('zip   : %s  (%.0f KB)' % (zip_path, os.path.getsize(zip_path) / 1024))


if __name__ == '__main__':
    main()
