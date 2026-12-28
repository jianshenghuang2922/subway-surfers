/* =========================================================
   地铁跑酷 · Subway Surfers 3D —— 入口
   依赖: three.js (r150 UMD, 本地 three.min.js) + src/ 下的 ES 模块
   ========================================================= */
import { camera, renderer, scene } from './core/render.js';
import { S, player } from './core/state.js';
import { runDebugHooks } from './debug/hooks.js';
import { activeCoins, activeObs } from './entities/pools.js';
import { resetGame } from './game/flow.js';
import { update } from './game/update.js';
import { groundHeightAt } from './systems/collision.js';
import { loadSave } from './systems/save.js';
import { bootPanel } from './ui/boot.js';
import { cardChars, cardPause, cardShop, cardStart, showCard } from './ui/hud.js';
import { applyChar, renderChars, renderMenu, renderShop } from './ui/shop.js';

/* ---- 副作用模块：只做「往场景里加东西」或「注册监听」，没有导出被别处引用，
   所以必须显式 import 一次，否则模块代码根本不会执行（v1.4.1 就漏了这 5 行）---- */
import './world/sky.js';        // 天空球（三段渐变）
import './world/lights.js';     // 半球光 + 主光 + 补光 + 轮廓光
import './world/ground.js';     // 地面 + 道床
import './world/sidewalk.js';   // 路缘 + 人行道 + 石基 + 铁栅栏
import './game/input.js';       // 键盘 / 触屏监听（换道、跳跃、滑铲、暂停、重开）

if (THREE.ColorManagement) THREE.ColorManagement.enabled = true;

if (typeof THREE === 'undefined') {
  document.body.innerHTML = '<div style="color:#fff;font:16px sans-serif;padding:40px">three.min.js 加载失败，请确认 asset/lib/three.min.js 存在，且通过 server/serve.py 打开页面。</div>';
  throw new Error('three.min.js missing');
}

/* 读本地存档 → 换装 → 渲染面板 */
loadSave();
applyChar(S.curChar);
renderChars();
renderShop();
renderMenu();

export function loop(now) {
  requestAnimationFrame(loop);
  let dt = (now - S.lastT) / 1000;
  S.lastT = now;
  if (!isFinite(dt) || dt <= 0) dt = 0.016;
  dt = Math.min(dt, 1 / 30);

  if (S.state !== 'paused') update(dt);
  renderer.render(scene, camera);
}

/* ---------------- 初始化 ---------------- */
resetGame();
if (bootPanel === 'chars') showCard(cardChars);
else if (bootPanel === 'shop') showCard(cardShop);
else showCard(cardStart);   // 主菜单：套全屏布局、收起游戏 HUD
requestAnimationFrame(loop);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && S.state === 'playing' && !S.godMode) {
    S.state = 'paused';
    showCard(cardPause);
  }
});
window.__DBG = () => ({
  state: S.state, speed: S.speed, travel: S.travel, coinCount: S.coinCount,
  coins: activeCoins.length, obs: activeObs.length,
  cx: activeCoins.map(c => [+c.mesh.position.x.toFixed(2), +c.mesh.position.z.toFixed(1)]),
  ox: activeObs.map(o => [+o.mesh.position.x.toFixed(2), +o.mesh.position.z.toFixed(1), o.type]),
  px: +player.x.toFixed(2), py: +player.y.toFixed(2),
  gnd: +groundHeightAt(player.x, 0, player.y).toFixed(2), air: !player.onGround,
  calls: renderer.info.render.calls, tris: renderer.info.render.triangles
});
window.__SUBWAY_READY__ = true;

runDebugHooks();
