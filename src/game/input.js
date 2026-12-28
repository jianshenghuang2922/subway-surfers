/* 键盘与触屏输入 */
import { canvas } from '../core/render.js';
import { S } from '../core/state.js';
import { doJump, doSlide, moveLane, startGame, togglePause } from './flow.js';
import { cardStart, showCard } from '../ui/hud.js';

window.addEventListener('keydown', e => {
  const k = e.key;
  // 在账号/密码输入框里打字时，别把方向键、空格、回车当成游戏操作
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown' || k === ' ' || k === 'Spacebar') e.preventDefault();

  if (S.state === 'ready' && (k === ' ' || k === 'Enter')) {
    if (!cardStart.classList.contains('hidden')) startGame();
    return;
  }
  if (S.state === 'over' && (k === 'r' || k === 'R' || k === 'Enter' || k === ' ')) { startGame(); return; }

  if (k === 'p' || k === 'P' || k === 'Escape') { togglePause(); return; }
  if (S.state !== 'playing') return;

  if (k === 'ArrowLeft' || k === 'a' || k === 'A') moveLane(-1);
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') moveLane(1);
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ' || k === 'Spacebar') doJump();
  else if (k === 'ArrowDown' || k === 's' || k === 'S') doSlide();
}, { passive: false });

// 触摸
canvas.addEventListener('touchstart', e => {
  const t = e.changedTouches[0];
  S.tStartX = t.clientX; S.tStartY = t.clientY; S.tStartT = Date.now(); S.tMoved = false;
}, { passive: true });

canvas.addEventListener('touchmove', e => {
  if (S.tMoved) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - S.tStartX, dy = t.clientY - S.tStartY;
  if (Math.abs(dx) < 28 && Math.abs(dy) < 28) return;
  S.tMoved = true;
  if (S.state !== 'playing') return;
  if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
  else if (dy < 0) doJump();
  else doSlide();
}, { passive: true });

canvas.addEventListener('touchend', () => {
  if (S.tMoved) return;
  if (Date.now() - S.tStartT > 320) return;
  if (S.state === 'ready' || S.state === 'over') startGame();
  else if (S.state === 'paused') { S.state = 'playing'; showCard(null); }
  else if (S.state === 'playing') doJump();
}, { passive: true });

/* ---------------- 角色 / 商店 ---------------- */
// 每个角色就是一套配色，换角色时直接改 runner.mats 里那些材质的颜色
