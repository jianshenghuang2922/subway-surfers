#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
本地开发服务：把项目根目录挂在 http://localhost:8080 上。

    python server/serve.py              # 默认读 conf/serve.json（8080），自动开浏览器
    python server/serve.py 9000         # 指定端口
    python server/serve.py --no-open    # 不开浏览器
    python server/serve.py --root .     # 指定挂载目录（默认项目根目录）

为什么必须起服务：源码按功能拆成了 ES 模块（src/），浏览器不允许 file:// 下的
import。配置见 conf/serve.json。
"""
import http.server
import json
import os
import socket
import socketserver
import sys
import threading
import webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(HERE)
CONF_PATH = os.path.join(PROJECT_ROOT, 'conf', 'serve.json')

DEFAULT_CONF = {
    'host': '127.0.0.1',
    'port': 8080,
    'port_scan': 20,
    'auto_open': True,
    'no_cache': True,
    'root': '.',
}


def load_conf():
    conf = dict(DEFAULT_CONF)
    try:
        with open(CONF_PATH, 'r', encoding='utf-8') as f:
            conf.update(json.load(f))
    except (OSError, ValueError) as e:
        sys.stderr.write('  conf/serve.json 读取失败，用默认值：%s\n' % e)
    return conf


CONF = load_conf()
ROOT = os.path.normpath(os.path.join(PROJECT_ROOT, CONF['root']))


class Handler(http.server.SimpleHTTPRequestHandler):
    # Windows 上 .js 有时会被注册表改成 text/plain，模块会被浏览器拒绝执行
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.json': 'application/json',
        '.css': 'text/css',
        '.html': 'text/html',
        '.png': 'image/png',
        '.woff2': 'font/woff2',
    })

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        # 开发时别缓存，改完刷新就生效
        if CONF.get('no_cache', True):
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, fmt, *args):
        # 只报错，不刷屏
        if len(args) > 1 and str(args[1])[0] in '45':
            sys.stderr.write('  %s\n' % (fmt % args))


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def pick_port(host, start, span):
    for port in range(start, start + max(1, span)):
        s = socket.socket()
        try:
            s.bind((host, port))
            s.close()
            return port
        except OSError:
            s.close()
    return start


def parse_args(argv):
    opts = {'port': None, 'no_open': False, 'root': None}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--no-open':
            opts['no_open'] = True
        elif a == '--root' and i + 1 < len(argv):
            i += 1
            opts['root'] = argv[i]
        elif a.isdigit():
            opts['port'] = int(a)
        i += 1
    return opts


def main():
    global ROOT
    opts = parse_args(sys.argv[1:])
    if opts['root']:
        ROOT = os.path.abspath(opts['root'])
    host = CONF['host']
    port = pick_port(host, opts['port'] or CONF['port'], CONF['port_scan'])
    url = 'http://localhost:%d/' % port

    httpd = Server((host, port), Handler)
    print('地铁跑酷 3D · 本地服务')
    print('  根目录: %s' % ROOT)
    print('  地址  : %s' % url)
    print('  配置  : %s' % CONF_PATH)
    print('  Ctrl+C 停止')
    if not opts['no_open'] and CONF.get('auto_open', True):
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\n已停止')
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()
