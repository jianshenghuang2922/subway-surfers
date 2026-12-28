/* 对象池 */
import { createCoin } from './coins.js';
import { createOb } from './obstacles.js';

/* ---------------- 对象池 ---------------- */
export const pools = { hurdle: [], bar: [], crate: [], train: [], ramp: [], coin: [] };
export const activeObs = [];
export const activeCoins = [];

export function takeOb(type) {
  const o = pools[type].pop() || createOb(type);
  o.active = true;
  o.mesh.visible = true;
  activeObs.push(o);
  return o;
}
export function freeOb(o) {
  o.active = false;
  o.vz = 0;
  o.mesh.visible = false;
  pools[o.type].push(o);
}
export function takeCoin() {
  const c = pools.coin.pop() || createCoin();
  c.active = true;
  c.mesh.visible = true;
  activeCoins.push(c);
  return c;
}
export function freeCoin(c) {
  c.active = false;
  c.mesh.visible = false;
  pools.coin.push(c);
}

