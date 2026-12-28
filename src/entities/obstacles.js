/* 五类障碍的几何、材质与工厂 */
import { OB_DEF } from '../core/config.js';
import { scene } from '../core/render.js';
import { glowMat } from './coins.js';
import { OUTLINE_MAT_BIG, addOutline } from './outline.js';

// —— 原版那套材质语言：橄榄绿石台 + 红白条纹软垫 + 暖橙梯形车顶 ——
export const matStone = new THREE.MeshStandardMaterial({ color: 0x4e5340, roughness: 0.86, metalness: 0.02 });
export const matStoneTop = new THREE.MeshStandardMaterial({ color: 0x616847, roughness: 0.80, metalness: 0.02 });
export const matStoneLow = new THREE.MeshStandardMaterial({ color: 0x363a2a, roughness: 0.92 });
export const matIron = new THREE.MeshStandardMaterial({ color: 0x4a4436, roughness: 0.72, metalness: 0.35 });
export const matWood = new THREE.MeshStandardMaterial({ color: 0xb5762f, roughness: 0.78, metalness: 0.04 });
export const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x8a5416, roughness: 0.82 });
export const matNavy = new THREE.MeshStandardMaterial({ color: 0x38335c, roughness: 0.62, metalness: 0.12 });
export const matNavyDark = new THREE.MeshStandardMaterial({ color: 0x2b2750, roughness: 0.70, metalness: 0.10 });
export const matGlass = new THREE.MeshStandardMaterial({
  color: 0xcfc8ec, roughness: 0.30, metalness: 0.18,
  emissive: 0x4e3f84, emissiveIntensity: 0.62
});
export const matHood = new THREE.MeshStandardMaterial({ color: 0x7a2a34, roughness: 0.75 });
export const matWarn = new THREE.MeshBasicMaterial({ color: 0xffd24a });
export const matFace = new THREE.MeshStandardMaterial({ color: 0xe4ddf2, roughness: 0.58, metalness: 0.06 });
// 车顶配色：原版车厢靠车顶区分，橙 / 暗红 / 砖红轮着来。
// 这里加了两支冷色（石板蓝、暗紫），否则并排三条车道全在橙色系里，
// 车顶上换道时根本分不清自己在哪条
export const TRAIN_COLORS = [0xc8763a, 0x7a2e3c, 0x3f5a72, 0xdcae4a, 0x8e3a1e, 0x5a3a6a];

// 红白条纹软垫的贴图：沿宽度方向一条条排开
export function bandTexture(a, b, n) {
  const c = document.createElement('canvas');
  c.width = n * 24; c.height = 48;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? b : a;
    g.fillRect(i * 24, 0, 24, 48);
  }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
export const matPad = new THREE.MeshStandardMaterial({ map: bandTexture('#d8324a', '#f4e8de', 6), roughness: 0.60 });

/* 坡道（录像里那个"车厢鼻子"）：不是工地的木板坡，而是把车头削成一个斜面 ——
   深酒红的坡面 + 品红箭头花纹 + 玫瑰色边条 + 深蓝底座。
   坡面花纹用一张 canvas 贴图，比拿十几个小方块拼干净得多 */
export const RAMP_FACE = '#451020';    // 坡面深酒红（渲染后会亮一档，这里要压暗）
export const RAMP_ACCENT = '#87136e';  // 品红花纹
export function rampTexture() {
  const c = document.createElement('canvas');
  // 画布长宽比要和坡面一致（坡面又窄又长），否则花纹会被拉长
  c.width = 256; c.height = 880;
  const g = c.getContext('2d');
  g.fillStyle = RAMP_FACE;
  g.fillRect(0, 0, 256, 880);
  // 上下各压一点暗，斜面才有纵深感
  const gr = g.createLinearGradient(0, 0, 0, 880);
  gr.addColorStop(0, 'rgba(0,0,0,.30)');
  gr.addColorStop(0.28, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,.14)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 880);

  g.fillStyle = RAMP_ACCENT;
  // 顶部小三角
  g.beginPath();
  g.moveTo(128, 34); g.lineTo(180, 138); g.lineTo(76, 138);
  g.closePath(); g.fill();
  // 中间菱形
  g.beginPath();
  g.moveTo(128, 178); g.lineTo(162, 224); g.lineTo(128, 270); g.lineTo(94, 224);
  g.closePath(); g.fill();
  // 底部大 V：箭头朝坡顶
  g.beginPath();
  g.moveTo(128, 318);
  g.lineTo(232, 880); g.lineTo(178, 880);
  g.lineTo(128, 500);
  g.lineTo(78, 880); g.lineTo(24, 880);
  g.closePath(); g.fill();

  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
export const matRampFace = new THREE.MeshStandardMaterial({ map: rampTexture(), roughness: 0.66, metalness: 0.06 });
export const matRampDeck = new THREE.MeshStandardMaterial({ color: 0x451020, roughness: 0.66, metalness: 0.06 });
export const matRampSide = new THREE.MeshStandardMaterial({ color: 0x454962, roughness: 0.72, metalness: 0.10 });
export const matRampTrim = new THREE.MeshStandardMaterial({ color: 0x9a6f6b, roughness: 0.78, metalness: 0.02 });

// 车顶用的梯形棱柱（截面下宽上窄），沿 z 拉伸
export function trapGeo(wb, wt, h, d) {
  const hb = wb / 2, ht = wt / 2, hd = d / 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -hb, 0, -hd, hb, 0, -hd, ht, h, -hd, -ht, h, -hd,
    -hb, 0, hd, hb, 0, hd, ht, h, hd, -ht, h, hd
  ], 3));
  g.setIndex([
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
    0, 4, 5, 0, 5, 1,
    3, 2, 6, 3, 6, 7,
    0, 3, 7, 0, 7, 4,
    1, 5, 6, 1, 6, 2
  ]);
  const flat = g.toNonIndexed();     // 拆成独立三角面，法线才是硬边
  flat.computeVertexNormals();
  return flat;
}

// 坡道用的楔形截面：低端在 +z（朝玩家），先斜升、顶端留一小段平顶（land）
// 平顶是必需的：车尾的碰撞判定有 ±0.45 的扫掠带，没有平顶角色会在
// 还差 0.2 米没升满的时候被车尾"撞"死
export function wedgeGeo(w, h, d, land) {
  const hw = w / 2, hd = d / 2, zb = -hd + land;
  const A = [-hw, 0, hd], Ap = [hw, 0, hd];
  const B = [-hw, h, zb], Bp = [hw, h, zb];
  const C = [-hw, h, -hd], Cp = [hw, h, -hd];
  const D = [-hw, 0, -hd], Dp = [hw, 0, -hd];
  const tri = [
    A, B, D, B, C, D,          // 左侧面
    Ap, Dp, Bp, Bp, Dp, Cp,    // 右侧面
    A, D, Dp, A, Dp, Ap,       // 底面
    A, Bp, B, A, Ap, Bp,       // 斜面
    B, Cp, C, B, Bp, Cp,       // 平顶
    D, Cp, Dp, D, C, Cp        // 背面
  ];
  const arr = new Float32Array(tri.length * 3);
  for (let i = 0; i < tri.length; i++) {
    arr[i * 3] = tri[i][0]; arr[i * 3 + 1] = tri[i][1]; arr[i * 3 + 2] = tri[i][2];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}

// 需要跳过去的矮路障：橄榄绿石台 + 压顶板 + 红白条纹软垫（软垫嵌在压顶板里）
export function buildHurdle(def) {
  const g = new THREE.Group();
  const W = def.w, D = def.d, H = def.h;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 0.16, D + 0.10), matStoneLow);
  foot.position.y = 0.08;
  const plinthH = H * 0.50 - 0.16;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W, plinthH, D), matStone);
  plinth.position.y = 0.16 + plinthH / 2;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.13, D + 0.10), matStoneTop);
  cap.position.y = H * 0.50 + 0.065;
  const padH = H * 0.44;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(W - 0.26, padH, D - 0.14), matPad);
  pad.position.y = H - padH / 2;
  for (const m of [foot, plinth, cap, pad]) { m.castShadow = true; g.add(m); }
  return g;
}

// 要滑铲钻过去的横梁：两根石柱 + 顶梁 + 吊在下面的条纹软垫
export function buildBar(def) {
  const g = new THREE.Group();
  const W = def.w, B = def.baseY, H = def.h;
  const top = B + H;                    // 横梁顶面 = 碰撞上沿
  const px = W / 2 - 0.10;
  const postH = top + 0.16;
  const postGeo = new THREE.BoxGeometry(0.22, postH, 0.22);
  const capGeo = new THREE.BoxGeometry(0.32, 0.12, 0.32);
  const baseGeo = new THREE.BoxGeometry(0.38, 0.16, 0.38);
  for (const sgn of [-1, 1]) {
    const p = new THREE.Mesh(postGeo, matStone);
    p.position.set(sgn * px, postH / 2, 0);
    const cap = new THREE.Mesh(capGeo, matStoneTop);
    cap.position.set(sgn * px, postH + 0.06, 0);
    const base = new THREE.Mesh(baseGeo, matStoneLow);
    base.position.set(sgn * px, 0.08, 0);
    p.castShadow = true;
    g.add(p, cap, base);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.18, 0.22, 0.36), matStoneTop);
  beam.position.y = top - 0.11; beam.castShadow = true;
  // 吊杆要露出来，否则软垫像是直接粘在横梁上
  const hangGeo = new THREE.BoxGeometry(0.05, 0.20, 0.05);
  for (const sgn of [-1, 1]) {
    const hg = new THREE.Mesh(hangGeo, matIron);
    hg.position.set(sgn * (W / 2 - 0.42), top - 0.28, 0);
    g.add(hg);
  }
  const padBase = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.07, 0.58), matStoneLow);
  padBase.position.y = B + 0.05;
  const padH = H * 0.60;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(W - 0.26, padH, 0.54), matPad);
  pad.position.y = B + padH / 2 + 0.04; pad.castShadow = true;
  // 横梁两端的黄灯
  const lampGeo = new THREE.SphereGeometry(0.12, 10, 8);
  for (const sgn of [-1, 1]) {
    const lamp = new THREE.Mesh(lampGeo, matWarn);
    lamp.position.set(sgn * (W / 2 - 0.05), top - 0.11, 0.21);
    g.add(lamp);
  }
  g.add(beam, padBase, pad);
  return g;
}

// 木箱：暖橙木身 + 四角立柱 + 两道铁箍 + 正反面 X 形加固
export function buildCrate(def) {
  const g = new THREE.Group();
  const W = def.w, D = def.d, H = def.h;
  const bodyH = H - 0.18;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, bodyH, D), matWood);
  body.position.y = bodyH / 2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(W + 0.10, 0.18, D + 0.10), matWoodDark);
  top.position.y = H - 0.09;
  body.castShadow = top.castShadow = true;
  g.add(body, top);

  const postGeo = new THREE.BoxGeometry(0.19, bodyH + 0.04, 0.19);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, matWoodDark);
      p.position.set(sx * (W / 2 - 0.02), (bodyH + 0.04) / 2, sz * (D / 2 - 0.02));
      g.add(p);
    }
  }
  for (const t of [0.30, 0.74]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.13, D + 0.04), matIron);
    b.position.y = bodyH * t;
    g.add(b);
  }
  const diag = Math.sqrt(W * W + bodyH * bodyH) * 0.94;
  for (const sz of [-1, 1]) {
    for (const rot of [0.79, -0.79]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(diag, 0.11, 0.05), matWoodDark);
      br.position.set(0, bodyH / 2, sz * (D / 2 + 0.012));
      br.rotation.z = rot;
      g.add(br);
    }
  }
  return g;
}

// 上坡道：照录像里"车厢鼻子"的做法 —— 整个坡就是车头削出来的一个斜面，
// 深酒红坡面 + 品红箭头花纹 + 玫瑰色边条 + 深蓝底座，跑上去正好接车顶
export const RAMP_LAND = 0.70;   // 顶端平顶长度，和 groundHeightAt 共用
export function buildRamp(def) {
  const g = new THREE.Group();
  const W = def.w, H = def.h, D = def.d;
  const sl = D - RAMP_LAND;                 // 斜面在 z 方向占的长度
  const ang = Math.atan2(H, sl);
  const L = Math.sqrt(H * H + sl * sl);     // 斜面实际长度
  const ny = Math.cos(ang), nz = Math.sin(ang);   // 斜面法线（朝上朝后）
  const zMid = (D / 2 + (-D / 2 + RAMP_LAND)) / 2;  // 斜面中点 z

  // 楔形本体：深蓝灰，和车厢裙板同色，侧面看就是车头
  const body = new THREE.Mesh(wedgeGeo(W, H, D, RAMP_LAND), matRampSide);
  body.castShadow = true;
  g.add(body);

  // 坡面：一块贴了品红箭头花纹的斜板，比本体窄一圈，两侧露出深蓝车头
  const bw = W - 0.36;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, L - 0.06), matRampFace);
  face.rotation.x = ang - Math.PI / 2;
  face.position.set(0, H / 2 + 0.025 * ny, zMid + 0.025 * nz);
  face.userData.noOutline = true;
  g.add(face);

  // 顶端平顶：同一套酒红，接上车顶脊。
  // 注意要整块压在楔形顶面之上，否则和楔形的顶面共面会打架（闪出一块深蓝）
  const deck = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.08, RAMP_LAND + 0.04), matRampDeck);
  deck.position.set(0, H + 0.03, -D / 2 + RAMP_LAND / 2);
  deck.castShadow = true;
  g.add(deck);

  // 两侧玫瑰色边条：沿坡面一路拉到平顶，是录像里最显眼的一条亮边
  const trimGeo = new THREE.BoxGeometry(0.20, 0.09, L - 0.04);
  const capGeo = new THREE.BoxGeometry(0.20, 0.09, RAMP_LAND + 0.06);
  for (const sgn of [-1, 1]) {
    const t = new THREE.Mesh(trimGeo, matRampTrim);
    t.rotation.x = ang;
    t.position.set(sgn * (bw / 2 - 0.06), H / 2 + 0.06 * ny, zMid + 0.06 * nz);
    t.userData.noOutline = true;
    g.add(t);

    const tc = new THREE.Mesh(capGeo, matRampTrim);
    tc.position.set(sgn * (bw / 2 - 0.06), H + 0.07, -D / 2 + RAMP_LAND / 2);
    tc.userData.noOutline = true;
    g.add(tc);
  }

  // 坡底挡块：横跨整条车道的一道深蓝矮墙，把坡脚"封"住，
  // 远看就是车头下面那块配重
  const bump = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.30, 0.26), matRampSide);
  bump.position.set(0, 0.15, D / 2 - 0.13);
  bump.castShadow = true;
  g.add(bump);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.30, 0.07, 0.30), matRampTrim);
  lip.position.set(0, 0.315, D / 2 - 0.13);
  lip.userData.noOutline = true;
  g.add(lip);

  return g;
}

// 地铁车厢：暖橙梯形车顶 + 深靛蓝车身 + 淡薰衣草窗带 + 车头红白 V 形
export function buildTrain(def) {
  const g = new THREE.Group();
  const D = def.d;
  const roofMat = new THREE.MeshStandardMaterial({
    color: TRAIN_COLORS[0], roughness: 0.62, metalness: 0.12, side: THREE.DoubleSide
  });

  const hem = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, D), matHood);
  hem.position.y = 0.07;
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.68, D), matNavyDark);
  skirt.position.y = 0.44;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.90, 1.78, D), matNavy.clone());
  body.position.y = 1.66;
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.84, D - 0.7), matGlass);
  win.position.y = 1.80;
  body.castShadow = true;
  g.add(hem, skirt, body, win);

  const frameGeo = new THREE.BoxGeometry(1.96, 0.90, 0.09);
  for (let z = -D / 2 + 1.1; z < D / 2 - 0.75; z += 1.15) {
    const f = new THREE.Mesh(frameGeo, matNavyDark);
    f.position.set(0, 1.80, z);
    f.userData.noOutline = true;
    g.add(f);
  }

  const roof = new THREE.Mesh(trapGeo(2.00, 1.26, 0.36, D), roofMat);
  roof.position.y = 2.55;
  roof.castShadow = true;
  g.add(roof);

  // 车顶横向压条：贴着梯形顶面（2.55+0.36=2.91），玩家跑在上面时有速度感
  const seamGeo = new THREE.BoxGeometry(1.12, 0.05, 0.12);
  for (let z = -D / 2 + 1.0; z < D / 2 - 0.5; z += 1.6) {
    const sm = new THREE.Mesh(seamGeo, matHood);
    sm.position.set(0, 2.885, z);
    sm.userData.noOutline = true;
    g.add(sm);
  }

  // 车头面：深色面板 + 红白 V 形 + 小黄菱形 + 车灯
  // 车头正脸：原版迎面开来的车厢就是一张"脸"——浅色面板 + 竖格栅 + 两只圆头灯。
  // 之前是深色面板配红白 V 形，看着像赛车而不是地铁
  const fz = D / 2 + 0.012, faceY = 1.50;
  const faceParts = [];
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.80, 1.50, 0.06), matFace);
  panel.position.set(0, faceY, fz);
  panel.userData.noOutline = true;
  faceParts.push(panel);
  g.add(panel);
  const grilleGeo = new THREE.BoxGeometry(0.07, 0.68, 0.05);
  for (let i = -2; i <= 2; i++) {
    const b = new THREE.Mesh(grilleGeo, matNavyDark);
    b.position.set(i * 0.17, faceY + 0.18, fz + 0.045);
    b.userData.noOutline = true;
    faceParts.push(b);
    g.add(b);
  }
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.18, 0.07), matNavyDark);
  band.position.set(0, faceY - 0.46, fz + 0.02);
  band.userData.noOutline = true;
  faceParts.push(band);
  g.add(band);

  const lampGeo = new THREE.SphereGeometry(0.145, 12, 9);
  for (const sgn of [-1, 1]) {
    const l = new THREE.Mesh(lampGeo, matWarn);
    l.position.set(sgn * 0.66, 0.66, fz + 0.04);
    l.userData.noOutline = true;
    faceParts.push(l);
    g.add(l);
  }
  // 车灯辉光：迎面开来的车全靠这两团光在雾里先被认出来
  const hl = new THREE.Sprite(glowMat);
  hl.scale.set(2.2, 1.5, 1);
  hl.position.set(0, 0.66, fz + 0.10);
  hl.userData.noOutline = true;
  faceParts.push(hl);
  g.add(hl);

  g.userData.roof = roof;
  g.userData.body = body;
  g.userData.face = faceParts;    // 车头正脸那堆零件，排成走廊时可以整组关掉
  return g;
}

export function createOb(type) {
  const def = OB_DEF[type];
  let mesh, tint = null, bodyTint = null;
  if (type === 'hurdle') mesh = buildHurdle(def);
  else if (type === 'bar') mesh = buildBar(def);
  else if (type === 'crate') mesh = buildCrate(def);
  else if (type === 'ramp') mesh = buildRamp(def);
  else {
    mesh = buildTrain(def);
    tint = mesh.userData.roof;
    bodyTint = mesh.userData.body;
    // 车厢零件是按 1.90 宽 / 2.91 高写的，按目标尺寸整体缩一下
    // （碰撞用 def.w / def.h，视觉必须和它们对上，否则"看着没碰到却撞了"）
    mesh.scale.x = def.w / 1.90;
    mesh.scale.y = def.h / 2.91;
  }
  // 障碍物统一加描边，和角色同一套卡通风格，不然是些光秃秃的方块
  addOutline(mesh, OUTLINE_MAT_BIG);
  mesh.visible = false;
  scene.add(mesh);
  return {
    type, mesh, tint, bodyTint, flip: false,
    w: def.w, h: def.h, d: def.d, baseY: def.baseY,
    active: false, prevZ: 0, vz: 0   // vz：在"世界滚动"之外自己额外前进的速度
  };
}

