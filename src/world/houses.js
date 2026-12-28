/* 都铎式木筋墙房子 */
import { scene } from '../core/render.js';
import { pick, rand } from '../core/util.js';

/* ---------------- 都铎式木筋墙房子 ---------------- */
// 用一张贴图同时解决"浅色灰泥 + 深色木梁 + 发光窗"，
// 每栋房子只要 1 个 draw call，不然几十栋房子光是木梁就要几百个 mesh
export function makeTudorTex(plaster, timber, variant) {
  const W = 256, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const e = document.createElement('canvas');
  e.width = W; e.height = H;
  const ge = e.getContext('2d');

  g.fillStyle = plaster; g.fillRect(0, 0, W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);

  // 灰泥的脏污
  for (let i = 0; i < 60; i++) {
    g.fillStyle = 'rgba(0,0,0,' + (0.03 + Math.random() * 0.06).toFixed(2) + ')';
    g.beginPath();
    g.arc(Math.random() * W, Math.random() * H, Math.random() * 26 + 6, 0, 7);
    g.fill();
  }

  // 木梁：外框 + 竖 + 横 + 斜撑
  const T = 11;
  g.fillStyle = timber;
  g.fillRect(0, 0, W, T); g.fillRect(0, H - T, W, T);
  g.fillRect(0, 0, T, H); g.fillRect(W - T, 0, T, H);
  g.fillRect(W / 2 - T / 2, 0, T, H * 0.46);
  g.fillRect(0, H * 0.46, W, T);
  // 下层的斜撑（都铎式标志性的"人"字）
  for (const bx of [0.25, 0.75]) {
    for (const rot of [0.62, -0.62]) {
      g.save();
      g.translate(W * bx, H * 0.72); g.rotate(rot);
      g.fillRect(-T / 2, -H * 0.2, T, H * 0.4);
      g.restore();
    }
  }

  // 窗：深色窗框 + 十字窗棂 + 发光的玻璃
  function win(x, y, w, h) {
    g.fillStyle = timber; g.fillRect(x - 7, y - 7, w + 14, h + 14);
    g.fillStyle = '#2a1c16'; g.fillRect(x, y, w, h);
    const panes = [
      [x + 4, y + 4, w / 2 - 6, h / 2 - 6],
      [x + w / 2 + 2, y + 4, w / 2 - 6, h / 2 - 6],
      [x + 4, y + h / 2 + 2, w / 2 - 6, h / 2 - 6],
      [x + w / 2 + 2, y + h / 2 + 2, w / 2 - 6, h / 2 - 6]
    ];
    g.fillStyle = '#ffe98a';
    ge.fillStyle = '#ffe98a';
    for (const pn of panes) { g.fillRect(pn[0], pn[1], pn[2], pn[3]); ge.fillRect(pn[0], pn[1], pn[2], pn[3]); }
  }

  if (variant === 0) {
    win(W * 0.14, H * 0.13, W * 0.32, H * 0.26);
  } else if (variant === 1) {
    win(W * 0.54, H * 0.13, W * 0.32, H * 0.26);
  } else if (variant === 2) {
    win(W * 0.09, H * 0.12, W * 0.30, H * 0.27);
    win(W * 0.61, H * 0.12, W * 0.30, H * 0.27);
  } else if (variant === 3) {
    win(W * 0.30, H * 0.10, W * 0.40, H * 0.30);
    win(W * 0.36, H * 0.55, W * 0.28, H * 0.15);
  } else {
    // 只开一扇小圆窗，立面更"空"，用来打散节奏
    g.fillStyle = timber;
    g.beginPath(); g.arc(W * 0.5, H * 0.24, W * 0.14, 0, 7); g.fill();
    g.fillStyle = '#2a1c16';
    g.beginPath(); g.arc(W * 0.5, H * 0.24, W * 0.11, 0, 7); g.fill();
    g.fillStyle = '#ffe98a';
    ge.fillStyle = '#ffe98a';
    g.beginPath(); g.arc(W * 0.5, H * 0.24, W * 0.085, 0, 7); g.fill();
    ge.beginPath(); ge.arc(W * 0.5, H * 0.24, W * 0.085, 0, 7); ge.fill();
  }

  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  const te = new THREE.CanvasTexture(e);
  te.encoding = THREE.sRGBEncoding;
  return { map: t, emissiveMap: te };
}

// 10 种立面 × 8 种屋顶，加上烟囱，长距离跑也不容易看出循环
export const FACADE = [
  makeTudorTex('#7f7a68', '#2f2119', 0),
  makeTudorTex('#8a8172', '#33241b', 1),
  makeTudorTex('#6f6b5c', '#2a1e17', 2),
  makeTudorTex('#8d8478', '#37271d', 3),
  makeTudorTex('#6b6a72', '#2b2028', 4),
  makeTudorTex('#7a6f60', '#33241b', 0),
  makeTudorTex('#847b6e', '#2c1f18', 2),
  makeTudorTex('#6d6a60', '#241a14', 1),
  makeTudorTex('#8f8878', '#352519', 3),
  makeTudorTex('#74706a', '#2a1e1a', 4)
];
export const facadeMats = FACADE.map((f, i) => new THREE.MeshLambertMaterial({
  map: f.map, emissiveMap: f.emissiveMap,
  emissive: i % 3 === 2 ? 0xff7ad0 : 0xffe98a,
  emissiveIntensity: 1.0
}));

export const ROOF_COLORS = [0x6e2434, 0x3f2c4c, 0x5c3226, 0x352c4e, 0x1f4a4a, 0x7a2c52, 0x2f3a5c, 0x50303a];
export const roofMats = ROOF_COLORS.map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));

// 双坡屋顶：三角截面棱柱，底面 y=0，屋脊 y=1
export const gableGeo = (function () {
  const g = new THREE.BufferGeometry();
  const v = [
    -0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5,
    -0.5, 0, -0.5, 0, 1, 0.5, -0.5, 0, 0.5,
    0.5, 0, -0.5, 0.5, 0, 0.5, 0, 1, 0.5,
    0.5, 0, -0.5, 0, 1, 0.5, 0, 1, -0.5,
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5,
    -0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, 0.5
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
})();

export const unitBox = new THREE.BoxGeometry(1, 1, 1);

export const houses = [];
export const CHIMNEY_MAT = new THREE.MeshLambertMaterial({ color: 0x6d5546 });

export function resetHouse(h, side, z) {
  const w = rand(7.1, 12.4);
  const hh = h.row === 1 ? rand(5.9, 11.8) : rand(9.3, 19.4);
  const d = rand(8.5, 15.5);
  const rh = rand(2.9, 6.5);
  h.body.scale.set(w, hh, d);
  h.body.position.y = hh / 2;
  h.body.material = pick(facadeMats);
  h.roof.scale.set(w * 1.1, rh, d * 1.1);
  h.roof.position.y = hh;
  h.roof.material = pick(roofMats);

  // 烟囱：约六成的房子有，位置随机，破掉"一排一模一样的尖顶"
  const hasChimney = Math.random() < 0.6;
  h.chimney.visible = hasChimney;
  if (hasChimney) {
    const cx = (Math.random() < 0.5 ? -1 : 1) * w * rand(0.12, 0.26);
    const cy = hh + rh * (1 - Math.abs(cx) / (w * 0.55)) + rand(1.16, 1.94);
    h.chimney.position.set(cx, cy, rand(-d * 0.26, d * 0.26));
    h.chimney.scale.set(rand(0.78, 1.16), rand(2.5, 3.7), rand(0.78, 1.16));
  }

  // 房子的近墙至少要退到栅栏(8.2)外面：房子宽度是随机的，写死一个中心点会让
  // 最宽的那几栋直接插到人行道上，所以按自身宽度反推
  const near = h.row === 1 ? 9.3 : 15.2;
  const xr = near + w / 2 + rand(0, h.row === 1 ? 4.6 : 11.5);
  h.mesh.position.set(side * xr, 0, z);
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 12; i++) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(unitBox, facadeMats[0]);
    const roof = new THREE.Mesh(gableGeo, roofMats[0]);
    const chimney = new THREE.Mesh(unitBox, CHIMNEY_MAT);
    body.castShadow = true; roof.castShadow = true; chimney.castShadow = true;
    grp.add(body, roof, chimney);
    const h = { mesh: grp, body, roof, chimney, side, row: 0 };
    resetHouse(h, side, 18 - i * 29.5);
    scene.add(grp);
    houses.push(h);
  }
  for (let i = 0; i < 12; i++) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(unitBox, facadeMats[0]);
    const roof = new THREE.Mesh(gableGeo, roofMats[0]);
    const chimney = new THREE.Mesh(unitBox, CHIMNEY_MAT);
    body.castShadow = true; roof.castShadow = true; chimney.castShadow = true;
    grp.add(body, roof, chimney);
    const h = { mesh: grp, body, roof, chimney, side, row: 1 };
    resetHouse(h, side, 14 - i * 20);
    scene.add(grp);
    houses.push(h);
  }
}

