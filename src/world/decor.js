/* 灯笼 / 雾 / 蝙蝠 / 炊烟 与它们的每帧动画 */
import { scene } from '../core/render.js';
import { S } from '../core/state.js';
import { rand } from '../core/util.js';
import { gates } from './gates.js';
import { houses } from './houses.js';

/* ---------------- 会动的元素：灯笼 / 雾 / 蝙蝠 / 炊烟 ---------------- */
// 一张柔和的圆形光斑贴图，灯笼光晕、雾、烟都用它，只是颜色和混合方式不同
export const SOFT_DOT = (function () {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.42, 'rgba(255,255,255,.42)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
})();

// —— 挂在拱门横梁下的灯笼 ——
export const LANTERN_MAT = new THREE.MeshBasicMaterial({ color: 0xffbe5c });
export const LANTERN_DARK = new THREE.MeshLambertMaterial({ color: 0x2a1a16 });
export const lanternGeo = new THREE.SphereGeometry(0.27, 12, 10);
export const lanternCapGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.11, 8);
export const lanternStrGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 4);
export const lanternHaloMat = new THREE.SpriteMaterial({
  map: SOFT_DOT, color: 0xff9a3c, transparent: true,
  blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75
});
export const lanterns = [];
for (const g of gates) {
  for (const lx of [-5.6, 5.6]) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 11.6, 0);
    pivot.scale.setScalar(1.55);
    const str = new THREE.Mesh(lanternStrGeo, LANTERN_DARK);
    str.scale.y = 1.95; str.position.y = -0.97;
    const body = new THREE.Mesh(lanternGeo, LANTERN_MAT);
    body.scale.set(1, 1.3, 1); body.position.y = -2.15;
    const cap = new THREE.Mesh(lanternCapGeo, LANTERN_DARK);
    cap.position.y = -1.87;
    const halo = new THREE.Sprite(lanternHaloMat);
    halo.scale.set(2.4, 2.4, 1);
    halo.position.y = -2.15;
    pivot.add(str, body, cap, halo);
    g.add(pivot);
    lanterns.push({ pivot, phase: rand(0, 6.28) });
  }
}

// —— 地面飘的雾 ——
export const fogs = [];
for (let i = 0; i < 14; i++) {
  const m = new THREE.SpriteMaterial({
    map: SOFT_DOT, color: 0xb58fb8, transparent: true,
    depthWrite: false, opacity: rand(0.10, 0.20)
  });
  const sp = new THREE.Sprite(m);
  const s = rand(18.6, 34);
  sp.scale.set(s, s * 0.55, 1);
  sp.position.set(rand(-14, 14), rand(1.2, 3.7), -i * 28 + rand(-9, 9));
  scene.add(sp);
  fogs.push({ sp, baseX: sp.position.x, phase: rand(0, 6.28), spd: rand(0.15, 0.4), amp: rand(1.5, 4) });
}

// —— 天上飞的蝙蝠 ——
export const BAT_MAT = new THREE.MeshLambertMaterial({ color: 0x1a0f18, side: THREE.DoubleSide });
export const batBodyGeo = new THREE.SphereGeometry(0.17, 8, 6);
export const batWingGeo = (function () {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 1.15, 0.05, -0.32, 0.18, 0, 0.62
  ], 3));
  g.computeVertexNormals();
  return g;
})();
export const bats = [];
for (let i = 0; i < 8; i++) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(batBodyGeo, BAT_MAT);
  body.scale.set(0.75, 1, 1.8);
  const wl = new THREE.Group(), wr = new THREE.Group();
  const w1 = new THREE.Mesh(batWingGeo, BAT_MAT);
  const w2 = new THREE.Mesh(batWingGeo, BAT_MAT); w2.scale.x = -1;
  wl.add(w1); wr.add(w2);
  g.add(body, wl, wr);
  g.scale.setScalar(rand(0.8, 1.4));
  scene.add(g);
  bats.push({
    g, wl, wr,
    cx: rand(-18, 18), cz: rand(-110, -35), cy: rand(9, 16),
    r: rand(6, 16), a: rand(0, 6.28), spd: rand(0.25, 0.6) * (Math.random() < 0.5 ? -1 : 1),
    flap: rand(0, 6.28)
  });
}
// 先摆到位：不然开局/暂停时 updateDecor 没跑，蝙蝠会堆在原点，两只翅膀正好摊在角色脚下
for (const b of bats) {
  b.g.position.set(b.cx + Math.cos(b.a) * b.r, b.cy + Math.sin(b.a * 2.7 + b.flap) * 1.2, b.cz + Math.sin(b.a) * b.r * 0.55);
  b.g.rotation.y = Math.atan2(-Math.sin(b.a) * b.r * b.spd, Math.cos(b.a) * b.r * 0.55 * b.spd);
}

// —— 屋顶炊烟 ——
export const smokes = [];
for (let i = 0; i < 14; i++) {
  const m = new THREE.SpriteMaterial({
    map: SOFT_DOT, color: 0xaea0ac, transparent: true, depthWrite: false, opacity: 0
  });
  const sp = new THREE.Sprite(m);
  sp.visible = false;
  scene.add(sp);
  smokes.push({ sp, life: 0, maxLife: 1, vy: 1, base: 1 });
}
export function respawnSmoke(sm) {
  // 只在"看得见"的那一段街上找烟囱，太远或已经跑到镜头后面的都不选
  let h = null;
  for (let k = 0; k < 26; k++) {
    const c = houses[(Math.random() * houses.length) | 0];
    if (!c.chimney.visible) continue;
    const z = c.mesh.position.z;
    if (z > -26 || z < -96) continue;
    h = c; break;
  }
  if (!h) {                       // 这一帧没找到合适的，下一帧再来
    sm.sp.visible = false;
    sm.life = 1; sm.maxLife = 1;
    return;
  }
  const p = h.chimney.position;
  sm.sp.position.set(h.mesh.position.x + p.x, p.y + 0.85, h.mesh.position.z + p.z);
  sm.life = rand(0, 0.6);          // 错开起始时间，避免整片一起冒
  sm.maxLife = rand(2.2, 3.4);
  sm.vy = rand(0.7, 1.3);
  sm.base = rand(1.4, 2.4);
  sm.sp.visible = true;
}
for (const sm of smokes) respawnSmoke(sm);
export function updateDecor(dt, dz) {
  for (const ln of lanterns) {
    ln.pivot.rotation.z = Math.sin(S.tGlobal * 1.4 + ln.phase) * 0.09;
    ln.pivot.rotation.x = Math.cos(S.tGlobal * 1.05 + ln.phase) * 0.06;
  }
  for (const f of fogs) {
    f.sp.position.z += dz;
    if (f.sp.position.z > 26) {
      f.sp.position.z -= 200;
      f.sp.position.y = rand(0.8, 2.4);
      f.baseX = rand(-9, 9);
    }
    f.sp.position.x = f.baseX + Math.sin(S.tGlobal * f.spd + f.phase) * f.amp;
    f.sp.material.opacity = 0.10 + 0.09 * (0.5 + 0.5 * Math.sin(S.tGlobal * 0.6 + f.phase));
  }
  for (const b of bats) {
    b.a += b.spd * dt;
    b.g.position.set(
      b.cx + Math.cos(b.a) * b.r,
      b.cy + Math.sin(b.a * 2.7 + b.flap) * 1.2,
      b.cz + Math.sin(b.a) * b.r * 0.55
    );
    b.g.rotation.y = Math.atan2(-Math.sin(b.a) * b.r * b.spd, Math.cos(b.a) * b.r * 0.55 * b.spd);
    const flap = Math.sin(S.tGlobal * 11 + b.flap) * 0.85;
    b.wl.rotation.z = flap;
    b.wr.rotation.z = -flap;
  }
  for (const sm of smokes) {
    if (!sm.sp.visible) { respawnSmoke(sm); continue; }
    sm.life += dt;
    sm.sp.position.z += dz;
    sm.sp.position.y += sm.vy * dt;
    sm.sp.position.x += Math.sin(sm.life * 1.7 + sm.maxLife * 3) * 0.28 * dt;
    const tt = sm.life / sm.maxLife;
    if (tt >= 1) { respawnSmoke(sm); continue; }
    const sc = sm.base * (0.75 + tt * 2.6);
    sm.sp.scale.set(sc, sc, 1);
    sm.sp.material.opacity = 0.50 * Math.sin(Math.PI * Math.min(1, tt * 1.12));
  }
}

/* ---------------- 抓捕人 ---------------- */
// 他不在滚动的世界里，永远跟着角色跑：z 固定 = 一直保持着那个追赶距离
