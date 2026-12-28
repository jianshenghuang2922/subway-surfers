/* 角色表、换装、商店与菜单渲染 */
import { S } from '../core/state.js';
import { runner } from '../entities/runner.js';
import { saveSave } from '../systems/save.js';
import { cardShop, showCard, showToast } from './hud.js';

/* ---------------- 角色 / 商店 ---------------- */
// 每个角色就是一套配色，换角色时直接改 runner.mats 里那些材质的颜色
export const CHARS = [
  { id: 'jake', name: '杰克', desc: '街头常客', price: 0,
    skin: 0xf3c8a0, hair: 0x5c3c1e, cap: 0xf2e9d6, cap2: 0xc8332b,
    hoodie: 0xeae2d2, hood: 0xdcd3c1, denim: 0x3f7cc0, shirt: 0xeae2d2,
    jeans: 0x4a9de0, shoe: 0xf2ece0, shoe2: 0x3f74c8, sole: 0xc2a878,
    pack: 0xd2d63a, pack2: 0x7f8f22, glove: 0xe8873c },

  { id: 'tricky', name: '崔琦', desc: '涂鸦少女', price: 600,
    skin: 0xf0c49c, hair: 0x3a2436, cap: 0x8c2f6a, cap2: 0xff5aa8,
    hoodie: 0x6a2f8f, hood: 0x53246f, denim: 0x3a1c4e, shirt: 0xff5aa8,
    jeans: 0x2e1738, shoe: 0xf0d8ea, shoe2: 0xc04a8a, sole: 0x8a6a80,
    pack: 0xff7a3c, pack2: 0xb54a18, glove: 0xff9a4a },

  { id: 'fresh', name: '弗雷什', desc: '复古玩家', price: 1600,
    skin: 0xdca97a, hair: 0x1f1a16, cap: 0x1f2a1c, cap2: 0x7ee04a,
    hoodie: 0xc8e04a, hood: 0xa8c03a, denim: 0x2f4a2a, shirt: 0x1f2a1c,
    jeans: 0x2a3038, shoe: 0xf6f2e6, shoe2: 0x4a8f3a, sole: 0x8a8a6a,
    pack: 0x1f2a1c, pack2: 0x7ee04a, glove: 0x7ee04a },

  { id: 'yutani', name: '尤塔尼', desc: '机械师', price: 2600,
    skin: 0xe8b98e, hair: 0x2a1a12, cap: 0xd2541f, cap2: 0x2a2a30,
    hoodie: 0x4a4a56, hood: 0x3a3a44, denim: 0x2a2a30, shirt: 0xd2541f,
    jeans: 0xc8642a, shoe: 0x2a2a30, shoe2: 0xd2541f, sole: 0x6a6a72,
    pack: 0x2a2a30, pack2: 0xd2541f, glove: 0xd2541f },

  { id: 'lucy', name: '露西', desc: '夜行舞者', price: 1400,
    skin: 0xf6d2b4, hair: 0xe07ab0, cap: 0xff8fc4, cap2: 0x7a2f6a,
    hoodie: 0xf6f0f4, hood: 0xe6dce6, denim: 0x7a2f6a, shirt: 0xff8fc4,
    jeans: 0xd8609c, shoe: 0xfff2fa, shoe2: 0x7a2f6a, sole: 0xc8a0b8,
    pack: 0x9a4ad0, pack2: 0x6a2a9a, glove: 0xffb0d8 },

  { id: 'spike', name: '斯派克', desc: '夜班巡警', price: 4200,
    skin: 0xc99a72, hair: 0x14100e, cap: 0x1a1a22, cap2: 0xc02a2a,
    hoodie: 0x24304a, hood: 0x1a2338, denim: 0x14181f, shirt: 0xc02a2a,
    jeans: 0x14181f, shoe: 0x2a2a32, shoe2: 0xc02a2a, sole: 0x4a4a52,
    pack: 0xc02a2a, pack2: 0x6a1414, glove: 0xc02a2a }
];

export function applyChar(id) {
  const c = CHARS.find(x => x.id === id) || CHARS[0];
  const M = runner.mats;
  if (!M) return;
  M.skin.color.setHex(c.skin);
  M.hair.color.setHex(c.hair);
  M.capW.color.setHex(c.cap);
  M.capR.color.setHex(c.cap2);
  M.hoodie.color.setHex(c.hoodie);
  M.hood.color.setHex(c.hood);
  M.denim.color.setHex(c.denim);
  M.shirt.color.setHex(c.shirt);
  M.jeans.color.setHex(c.jeans);
  M.shoeG.color.setHex(c.shoe);
  M.shoeR.color.setHex(c.shoe2);
  M.sole.color.setHex(c.sole);
  M.pack.color.setHex(c.pack);
  M.packDark.color.setHex(c.pack2);
  M.glove.color.setHex(c.glove);
}

export const elChGrid = document.getElementById('chGrid');
export const elShopList = document.getElementById('shopList');
export const elShopWallet = document.getElementById('shopWallet');
export const elWalletChip = document.getElementById('walletChip');
export const elMenuCoin = document.getElementById('menuCoin');
export const elMenuAvatar = document.getElementById('menuAvatar');
export const elMenuName = document.getElementById('menuName');
export const elMenuLevel = document.getElementById('menuLevel');
export const elMenuSub = document.getElementById('menuSub');

export const fmtNum = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const hex6 = n => '#' + ('000000' + n.toString(16)).slice(-6);

// 纯 CSS 拼的小人预览
export function figHTML(c) {
  return '<div class="ch-fig" style="--cap:' + hex6(c.cap) + ';--cap2:' + hex6(c.cap2) +
    ';--skin:' + hex6(c.skin) + ';--body:' + hex6(c.hoodie) + ';--leg:' + hex6(c.jeans) + '">' +
    '<span class="f-cap"></span><span class="f-head"></span><span class="f-body"></span>' +
    '<span class="f-leg l"></span><span class="f-leg r"></span></div>';
}

export function updateWallet() {
  if (elWalletChip) elWalletChip.textContent = fmtNum(S.wallet);
  if (elShopWallet) elShopWallet.textContent = fmtNum(S.wallet);
  if (elMenuCoin) elMenuCoin.textContent = fmtNum(S.wallet);
}

// 等级只是给主菜单凑个热闹：按历史最高分折算，最高 99
export function menuLevel() {
  return Math.max(1, Math.min(99, 1 + Math.floor(S.best / 2500)));
}

export function renderMenu() {
  updateWallet();
  const c = CHARS.find(x => x.id === S.curChar) || CHARS[0];
  if (elMenuAvatar) elMenuAvatar.innerHTML = figHTML(c);
  if (elMenuName) elMenuName.textContent = c.name;
  if (elMenuLevel) elMenuLevel.textContent = menuLevel();
}

export function renderChars() {
  if (!elChGrid) return;
  elChGrid.innerHTML = CHARS.map(c => {
    const own = S.ownedChars.indexOf(c.id) >= 0;
    const on = S.curChar === c.id;
    const tag = on ? '<div class="tag use">使用中</div>'
      : own ? '<div class="tag own">已拥有</div>'
      : '<div class="tag buy">' + fmtNum(c.price) + '</div>';
    return '<div class="ch-card' + (on ? ' on' : '') + (own ? '' : ' lock') +
      '" data-id="' + c.id + '">' + figHTML(c) +
      '<div class="nm">' + c.name + '</div>' + tag + '</div>';
  }).join('');
}

export function renderShop() {
  if (!elShopList) return;
  elShopList.innerHTML = CHARS.map(c => {
    const own = S.ownedChars.indexOf(c.id) >= 0;
    const on = S.curChar === c.id;
    let btn;
    if (on) btn = '<button class="buy-btn equip" disabled>使用中</button>';
    else if (own) btn = '<button class="buy-btn equip" data-act="use" data-id="' + c.id + '">装备</button>';
    else btn = '<button class="buy-btn" data-act="buy" data-id="' + c.id + '"' +
      (S.wallet < c.price ? ' disabled' : '') + '>' + fmtNum(c.price) + '</button>';
    return '<div class="shop-row">' + figHTML(c) +
      '<div class="info"><div class="nm">' + c.name + '</div>' +
      '<div class="ds">' + c.desc + '</div></div>' + btn + '</div>';
  }).join('');
  updateWallet();
}

if (elChGrid) {
  elChGrid.addEventListener('click', e => {
    const card = e.target.closest('.ch-card');
    if (!card) return;
    const id = card.dataset.id;
    if (S.ownedChars.indexOf(id) < 0) { renderShop(); showCard(cardShop); return; }
    S.curChar = id;
    saveSave(); applyChar(id); renderChars(); renderShop(); renderMenu();
  });
}

if (elShopList) {
  elShopList.addEventListener('click', e => {
    const b = e.target.closest('.buy-btn');
    if (!b || b.disabled) return;
    const id = b.dataset.id;
    if (b.dataset.act === 'use') {
      S.curChar = id; saveSave(); applyChar(id);
    } else {
      const c = CHARS.find(x => x.id === id);
      if (!c || S.wallet < c.price) return;
      S.wallet -= c.price;
      S.ownedChars.push(id);
      S.curChar = id;
      saveSave(); applyChar(id);
      showToast('已解锁「' + c.name + '」');
    }
    renderChars(); renderShop(); renderMenu();
  });
}
