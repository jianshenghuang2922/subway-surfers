/* 按钮绑定与启动面板 */
import { CAM_Y, CAM_Z } from '../core/config.js';
import { camPos, fitView, renderer } from '../core/render.js';
import { S } from '../core/state.js';
import { startGame, togglePause } from '../game/flow.js';
import { cardChars, cardShop, cardStart, showCard, showToast } from './hud.js';
import { renderChars, renderMenu, renderShop } from './shop.js';

document.getElementById('btnChars').addEventListener('click', () => {
  renderChars(); showCard(cardChars);
});
document.getElementById('btnShop').addEventListener('click', () => {
  renderShop(); showCard(cardShop);
});
document.getElementById('btnCharsBack').addEventListener('click', () => {
  renderChars(); showCard(cardStart);
});
document.getElementById('btnShopBack').addEventListener('click', () => {
  renderShop(); showCard(cardStart);
});

// 侧栏里还没做的功能：点一下给个提示，别让人以为是坏了
document.querySelectorAll('.side-btn.soon').forEach(b => {
  b.addEventListener('click', () => {
    showToast('「' + b.dataset.soon + '」还没做，先专注跑酷吧');
  });
});
// 调试：?panel=chars|shop|login 直接打开对应面板，方便截图。
// 真正的 showCard 放在文件末尾的初始化里（那里会覆盖这里），所以只记下要开哪张
export const _pn = /[?&]panel=(\w+)/.exec(location.search);
export const bootPanel = _pn ? _pn[1] : null;

document.getElementById('btnStart').addEventListener('click', startGame);
document.getElementById('btnRetry').addEventListener('click', startGame);
document.getElementById('btnMenu').addEventListener('click', () => {
  S.state = 'ready';
  renderMenu();
  showCard(cardStart);
});
document.getElementById('btnResume').addEventListener('click', () => { S.state = 'playing'; showCard(null); });
document.getElementById('btnPause').addEventListener('click', togglePause);

window.addEventListener('resize', () => {
  fitView();
  renderer.setSize(window.innerWidth, window.innerHeight);
  camPos.set(0, CAM_Y * S.camScale, CAM_Z * S.camScale);
});

/* ---------------- 碰撞（扫掠区间，避免高速穿透） ---------------- */
// 脚下地面高度。玩家永远在 z=0，所以只要问"此刻 z=0 处有什么能踩的"
// 车顶 = 车厢高度；坡道 = 沿 z 线性升高。返回最大值（同时压着车和坡道时取高的）
// y 是玩家当前高度：已经在顶上时把横向判定放宽 0.18，
// 相邻两列车顶之间那 0.17 的缝就能跨过去 —— 这是"车顶上换道"的前提
