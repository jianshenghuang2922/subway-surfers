#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自动化回归：起本地服务 + 无头浏览器，跑 src/debug/hooks.js 里的调试钩子并断言输出。

    python tests/regression.py            # 跑全部用例
    python tests/regression.py ramp       # 只跑名字里含 ramp 的用例
    python tests/regression.py --port 8123  # 复用已启动的服务

用例与 docs/testing.md 的「自动化用例」表一一对应。
其中 modules 是静态检查（模块引用图），input 用 ?keytest=1 钩子在页面内合成按键事件。
"""
import html
import io
import os
import re
import socket
import subprocess
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CHROME_CANDIDATES = [
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
]


# ---------------------------------------------------------------- 断言工具
def has(*subs):
    def f(t):
        miss = [s for s in subs if s not in t]
        return (not miss, '缺少 %s' % miss if miss else '')
    return f


def rx(pattern, flags=0):
    def f(t):
        m = re.search(pattern, t, flags)
        return (bool(m), '未匹配 /%s/' % pattern)
    return f


def ramp_peak(min_peak=4.70):
    """?ramplog=1 的轨迹：LOG 帧号:y/gnd/x ...，断言峰值够高、结尾落地、贴地"""
    def f(t):
        if not t.startswith('LOG '):
            return (False, '不是 LOG 输出')
        pts = re.findall(r'(\d+):([\d.]+)/([\d.]+)/(-?[\d.]+)', t)
        if len(pts) < 10:
            return (False, '轨迹点太少: %d' % len(pts))
        ys = [float(p[1]) for p in pts]
        peak = max(ys)
        if peak < min_peak:
            return (False, '峰值 %.2f < %.2f' % (peak, min_peak))
        if ys[-1] > 0.02:
            return (False, '结尾没落地 y=%.2f' % ys[-1])
        # 上坡段应单调不减，下坡段应单调不增
        up = ys.index(peak)
        if any(ys[i + 1] < ys[i] - 0.02 for i in range(up)):
            return (False, '上坡段有回退')
        if any(ys[i + 1] > ys[i] + 0.02 for i in range(up, len(ys) - 1)):
            return (False, '下坡段有反弹')
        return (True, '峰值 %.2f 结尾 %.2f' % (peak, ys[-1]))
    return f


# ---------------------------------------------------------------- 用例表
# name, query, 断言, 说明
CASES = [
    ('boot', 'auto=1&nointro=1&dump=1',
     lambda t: (
         t.startswith('DBG ') and 'st=playing' in t and '!HIDDEN' not in t
         and re.search(r'calls=(\d+)', t) and int(re.search(r'calls=(\d+)', t).group(1)) > 100,
         '场景/循环未正常启动'),
     '冷启动：模块加载、场景构建、主循环'),
    ('overlap', 'auto=1&nointro=1&overlap=60',
     has('OVL hits=0'), '60 秒内坡道不与同车道障碍在 z 上重叠'),
    ('shadow', 'auto=1&nointro=1&shadow=60',
     has('SH ', 'ride=0'), '60 秒内没有"已在车顶/坡面上却被判撞车"的帧'),
    ('ramp_up_down', 'auto=1&nointro=1&rampdemo=1&ramplog=1',
     ramp_peak(4.70), '上坡→车顶(4.76)→下坡→落地 轨迹连续'),
    ('ramp_lane_swap', 'auto=1&nointro=1&rampdemo=2&ramplog=1&swap=1',
     ramp_peak(4.70), '车顶换道后仍然沿坡道落地'),
    ('hit_once', 'auto=1&nointro=1&hit=120&hits=1',
     has('HIT state=playing', 'guard=chase', 'has=true'), '第一次被抓：进入追捕而非直接结束'),
    ('hit_twice', 'auto=1&nointro=1&hit=120&hits=2',
     has('HIT state=over'), '追捕中再撞：游戏结束'),
    ('guard_leave', 'auto=1&nointro=1&gl=12',
     has('GL ', 'guard=hidden', 'has=false'), '追捕者 10 秒后退场'),
    ('guard_relife', 'auto=1&nointro=1&hit=120&hits=2&gap=700',
     has('HIT state=playing', 'guard=hidden', 'has=false'), '退场后再撞只是重新被逮住'),
    ('shop_buy', 'ui=buy',
     has('UI shop=true', 'owned=true', 'cur=tricky'), '未解锁角色 → 商店 → 购买 链路'),
    ('input', 'auto=1&nointro=1&god=1&keytest=1',
     lambda t: (
         t.startswith('KEY ') and re.search(r'L px=-3\.\d', t) and re.search(r'R px=3\.\d', t)
         and re.search(r'U maxPy=[1-9]', t) and 'air=true' in t,
         '按键未生效: %s' % t[:160]),
     '键盘输入：左移 / 右移 / 跳跃生效'),
]

# 副作用模块清单：这些文件只靠「被 import 一次」来执行顶层代码，漏掉就会静默失效
SIDE_EFFECT_MODULES = [
    'src/world/sky.js', 'src/world/lights.js', 'src/world/ground.js',
    'src/world/sidewalk.js', 'src/game/input.js',
]


def check_modules():
    """静态检查 src/ 的引用图：从 main.js 出发必须能到达全部模块（不许有孤岛）"""
    src_root = os.path.join(ROOT, 'src')
    mods = {}
    for base, _dirs, files in os.walk(src_root):
        for fn in files:
            if not fn.endswith('.js'):
                continue
            path = os.path.join(base, fn)
            rel = os.path.relpath(path, ROOT).replace('\\', '/')
            text = io.open(path, encoding='utf-8').read()
            deps = []
            for m in re.findall(r"(?:from|import)\s+'(\.[^']+)'", text):
                deps.append(os.path.normpath(os.path.join(os.path.dirname(rel), m)).replace('\\', '/'))
            mods[rel] = deps

    seen = set()

    def dfs(k):
        if k in seen:
            return
        seen.add(k)
        for d in mods.get(k, []):
            dfs(d)

    dfs('src/main.js')
    orphans = sorted(set(mods) - seen)
    if orphans:
        return (False, '未被 import 的模块（顶层代码不会执行）: ' + ', '.join(orphans))
    missing = [m for m in SIDE_EFFECT_MODULES if m not in seen]
    if missing:
        return (False, '副作用模块不可达: ' + ', '.join(missing))
    return (True, '%d 个模块全部可达' % len(mods))


# ---------------------------------------------------------------- 基础设施
def find_chrome():
    for p in CHROME_CANDIDATES:
        if os.path.exists(p):
            return p
    raise SystemExit('找不到 Chrome / Edge，可用环境变量 CHROME 指定')


def free_port(start=8130):
    for port in range(start, start + 50):
        s = socket.socket()
        try:
            s.bind(('127.0.0.1', port))
            s.close()
            return port
        except OSError:
            s.close()
    raise SystemExit('没有可用端口')


def wait_http(url, timeout=10):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with urllib.request.urlopen(url, timeout=1) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.2)
    return False


def http_status(url):
    try:
        with urllib.request.urlopen(url, timeout=3) as r:
            return r.status
    except Exception as e:
        return getattr(e, 'code', 0)


def run_case(chrome, base, name, query, check, desc, budget=9000):
    url = base + 'index.html?' + query
    cmd = [chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars',
           '--window-size=1280,720', '--virtual-time-budget=%d' % budget,
           '--dump-dom', url]
    try:
        out = subprocess.run(cmd, capture_output=True, timeout=90).stdout.decode('utf-8', 'replace')
    except subprocess.TimeoutExpired:
        return (name, False, '超时', desc)
    m = re.search(r'<title>(.*?)</title>', out, re.S)
    title = html.unescape(m.group(1)).strip() if m else ''
    ok, msg = check(title)
    return (name, ok, msg if not ok else title, desc)


def main():
    argv = sys.argv[1:]
    only = None
    port = None
    i = 0
    while i < len(argv):
        if argv[i] == '--port' and i + 1 < len(argv):
            i += 1
            port = int(argv[i])
        else:
            only = argv[i]
        i += 1

    chrome = os.environ.get('CHROME') or find_chrome()
    proc = None
    if port is None:
        port = free_port()
        proc = subprocess.Popen(
            [sys.executable, os.path.join(ROOT, 'server', 'serve.py'), str(port), '--no-open'],
            cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = 'http://localhost:%d/' % port

    try:
        if not wait_http(base + 'index.html'):
            raise SystemExit('本地服务没起来：%s' % base)

        results = []
        if not only or 'modules' in only or only == 'all':
            ok, msg = check_modules()
            results.append(('modules', ok, msg, '模块引用图：无孤立模块，副作用模块都可达'))
        # 静态资源可达性（模块、三方库、字体、配置）
        if not only or 'assets' in only:
            bad = []
            for u in ['index.html', 'src/main.js', 'asset/lib/three.min.js',
                      'font/fonts.css', 'font/LilitaOne-Regular.woff2', 'conf/serve.json']:
                st = http_status(base + u)
                if st != 200:
                    bad.append('%s=%s' % (u, st))
            results.append(('assets', not bad, '全部 200' if not bad else '异常: ' + ', '.join(bad),
                            '静态资源可访问'))

        for name, query, check, desc in CASES:
            if only and only not in name and only != 'all':
                continue
            results.append(run_case(chrome, base, name, query, check, desc))

        width = max(len(r[0]) for r in results)
        fails = 0
        print('地铁跑酷 3D · 自动化回归（%s）' % base)
        for name, ok, msg, desc in results:
            print('  %s %-*s  %s' % ('PASS' if ok else 'FAIL', width, name, desc))
            if not ok:
                fails += 1
                print('       ↳ %s' % msg[:300])
        print('\n%d/%d 通过' % (len(results) - fails, len(results)))
        sys.exit(1 if fails else 0)
    finally:
        if proc is not None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == '__main__':
    main()
