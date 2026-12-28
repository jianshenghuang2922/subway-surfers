/* 随机数与插值小工具 */


/* ---------------- 小工具 ---------------- */
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = n => (Math.random() * n) | 0;
export const pick = a => a[(Math.random() * a.length) | 0];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
export const lerp = (a, b, t) => a + (b - a) * t;
export function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
