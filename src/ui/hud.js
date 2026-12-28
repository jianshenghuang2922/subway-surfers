/* HUD、提示、面板切换 */
import { S } from '../core/state.js';
import { renderMenu } from './shop.js';

/* ---------------- UI ---------------- */
export const elScore = document.getElementById('score');
export const elToast = document.getElementById('toast');
export function showToast(msg, dur) {
  if (!elToast) return;
  elToast.textContent = msg;
  elToast.classList.add('show');
  clearTimeout(S.toastTimer);
  S.toastTimer = setTimeout(() => elToast.classList.remove('show'), dur || 2300);
}
export const elDist = document.getElementById('dist');
export const elCoins = document.getElementById('coins');
export const overlay = document.getElementById('overlay');
export const elHud = document.getElementById('hud');
export const cardStart = document.getElementById('cardStart');
export const cardOver = document.getElementById('cardOver');
export const cardPause = document.getElementById('cardPause');
export const cardChars = document.getElementById('cardChars');
export const cardShop = document.getElementById('cardShop');
export const oScore = document.getElementById('oScore');
export const oDist = document.getElementById('oDist');
export const oCoins = document.getElementById('oCoins');
export const oBest = document.getElementById('oBest');

export function showCard(which) {
  [cardStart, cardOver, cardPause, cardChars, cardShop].forEach(c => c.classList.add('hidden'));
  // 主菜单是全屏布局，暗角要淡一点，不然两侧按钮糊成一片
  overlay.classList.toggle('menu-mode', which === cardStart);
  // 主菜单/角色/商店有自己的资源显示，游戏里的分数/金币 HUD 收起来
  if (elHud) elHud.classList.toggle('off',
    which === cardStart || which === cardChars || which === cardShop);
  if (which) {
    overlay.classList.remove('hide');
    which.classList.remove('hidden');
    if (which === cardStart) renderMenu();
  } else {
    overlay.classList.add('hide');
  }
}

/* ---- 关卡分段：录屏里的关卡是"一段一段"的，不是每行掷一次骰子 ----
   corridor 段：两侧连续排着车厢、只留一条缝，人贴着车流跑（录屏 0~12s、70~80s）
   open 段：开阔路面，只有矮障碍和金币，迎面火车在这儿冲过来（录屏 30s、78s）
   长度用"米"计而不是"秒"，速度涨上去以后空间布局才稳定 */
