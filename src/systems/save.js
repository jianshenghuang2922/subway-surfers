/* 本地存档 */
import { S } from '../core/state.js';

/* ---------------- 本地存档 ---------------- */
// 一份存档，一台设备，存 localStorage：金币 / 已解锁角色 / 当前角色 / 最高分。
// 没有账号、没有后端——清浏览器数据就没了。这是有意的取舍，别指望它跨设备。
export const SAVE_KEY = 'subway_save_v1';
export const LEGACY = { wallet: 'subway_wallet', owned: 'subway_owned', char: 'subway_char', best: 'subway_best' };

export function loadSave() {
  let d = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) d = JSON.parse(raw);
  } catch (e) { d = null; }

  // 老版本把四个值拆成四个键存：读一次迁进新格式，进度不丢
  if (!d) {
    try {
      const w = localStorage.getItem(LEGACY.wallet);
      if (w !== null) {
        d = {
          wallet: parseInt(w, 10) || 0,
          owned: JSON.parse(localStorage.getItem(LEGACY.owned) || '["jake"]'),
          char: localStorage.getItem(LEGACY.char) || 'jake',
          best: parseInt(localStorage.getItem(LEGACY.best) || '0', 10) || 0
        };
        Object.keys(LEGACY).forEach(k => localStorage.removeItem(LEGACY[k]));
      }
    } catch (e) {}
  }

  // 新档第一次进送 800 启动资金，不然商店点开全是买不起的
  S.wallet = d && typeof d.wallet === 'number' ? d.wallet : 800;
  S.ownedChars = (d && Array.isArray(d.owned) && d.owned.length) ? d.owned.slice() : ['jake'];
  S.curChar = (d && d.char) || 'jake';
  S.best = d && typeof d.best === 'number' ? d.best : 0;

  if (S.ownedChars.indexOf('jake') < 0) S.ownedChars.unshift('jake');
  if (S.ownedChars.indexOf(S.curChar) < 0) S.curChar = 'jake';
  saveSave();
}

export function saveSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      wallet: S.wallet, owned: S.ownedChars, char: S.curChar, best: S.best, at: Date.now()
    }));
  } catch (e) {}
}

