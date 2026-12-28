/* 角色骨架与影子 */
import { scene } from '../core/render.js';
import { matHood } from './obstacles.js';
import { addOutline } from './outline.js';

/* ---------------- 角色：Jake ---------------- */
export const playerGroup = new THREE.Group();
scene.add(playerGroup);
// 外层放大组：让角色在画面里更醒目（不影响碰撞盒）
export const runnerRoot = new THREE.Group();
runnerRoot.scale.setScalar(1.08);
playerGroup.add(runnerRoot);

// 几何体缓存（按真实尺寸建，描边着色器依赖物体空间法线）
export const GEO = {};
export const sphereGeo = r => {
  const k = 'S' + r.toFixed(3);
  return GEO[k] || (GEO[k] = new THREE.SphereGeometry(r, 22, 16));
};
export const capGeo2 = (r, len) => {
  const k = 'C' + r.toFixed(3) + '_' + len.toFixed(3);
  return GEO[k] || (GEO[k] = new THREE.CapsuleGeometry(r, len, 8, 18));
};

export const runner = (function buildRunner() {
  const g = new THREE.Group();
  const M = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.85 : r });

  // 配色对齐录屏里的角色：米白色帽子 + 红色帽檐 + 米白上衣 + 蓝色背带裤 + 黄绿色背包
  const matSkin = M(0xf3c8a0, 0.9);
  const matHair = M(0x5c3c1e, 0.95);
  const matCapW = M(0xf2e9d6, 0.78);
  const matCapR = M(0xc8332b, 0.72);
  const matHoodie = M(0xeae2d2, 0.88);
  const matHood = M(0xdcd3c1, 0.9);
  const matDenim = M(0x3f7cc0, 0.86);
  const matShirt = M(0xeae2d2, 0.88);
  const matJeans = M(0x4a9de0, 0.86);
  const matShoeG = M(0xf2ece0, 0.78);   // 鞋面：米白
  const matShoeR = M(0x3f74c8, 0.72);   // 鞋侧装饰条：蓝
  const matSole = M(0xc2a878, 0.9);     // 生胶鞋底
  const matGlove = M(0xe8873c, 0.86);   // 橙色手套（录屏里袖口露出的就是这截橙）
  const matPack = M(0xd2d63a, 0.78);
  const matPackDark = M(0x7f8f22, 0.84);
  const matEye = new THREE.MeshBasicMaterial({ color: 0x2a1e14 });

  const ball = (r, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(sphereGeo(r), mat);
    m.position.set(x, y, z);
    m.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
    m.castShadow = true;
    return m;
  };
  const capm = (r, len, mat, x, y, z) => {
    const m = new THREE.Mesh(capGeo2(r, len), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };
  const tor = (r, tube, mat, x, y, z, rx) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 24), mat);
    m.position.set(x, y, z);
    if (rx !== undefined) m.rotation.x = rx;
    m.castShadow = true;
    return m;
  };

  /* ---------- 胯 / 躯干 ---------- */
  g.add(ball(0.215, matJeans, 0, 0.83, 0, 1.02, 0.8, 0.92));
  // 白色连帽卫衣躯干（前后压扁、左右加宽，才不像根圆筒）
  g.add(ball(0.238, matHoodie, 0, 1.19, 0, 1.05, 1.56, 0.80));
  // 胸口加宽一点，做出肩线，不然整体像个上下一般粗的雪人
  g.add(ball(0.246, matHoodie, 0, 1.36, 0, 1.06, 0.62, 0.76));
  // 卫衣下摆
  g.add(ball(0.245, matHoodie, 0, 0.90, 0, 1.0, 0.35, 0.82));
  // 红色内搭（正面露出一条）
  g.add(ball(0.20, matShirt, 0, 1.20, -0.075, 0.72, 1.15, 0.9));

  /* ---------- 牛仔马甲：后背壳 + 肩带 ---------- */
  g.add(ball(0.252, matDenim, 0, 1.20, 0.075, 1.03, 1.06, 0.72));
  g.add(capm(0.052, 0.13, matDenim, -0.175, 1.44, 0.01));
  g.add(capm(0.052, 0.13, matDenim, 0.175, 1.44, 0.01));

  /* ---------- 帽兜：脑后一块扁扁的折叠 + 领口一圈 ---------- */
  g.add(ball(0.188, matHood, 0, 1.398, 0.145, 1.0, 0.42, 0.60));
  g.add(tor(0.098, 0.024, matHood, 0, 1.458, 0.012, Math.PI / 2));

  /* ---------- 背包 ---------- */
  // 方一点的背包才像原版那个带图案的书包，圆球看着像气球
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.335, 0.165), matPack);
  packBody.position.set(0, 1.245, 0.238);
  packBody.castShadow = true;
  g.add(packBody);
  // 背包正面的图案块（原版是个黄绿色的印花）
  const packLogo = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.115, 0.03), matPackDark);
  packLogo.position.set(0, 1.30, 0.325);
  g.add(packLogo);
  // 背包盖 + 底兜
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.175), matPackDark);
  packFlap.position.set(0, 1.40, 0.238);
  g.add(packFlap);
  g.add(capm(0.030, 0.17, matPackDark, -0.128, 1.38, 0.12));
  g.add(capm(0.030, 0.17, matPackDark, 0.128, 1.38, 0.12));

  /* ---------- 脖子 ---------- */
  g.add(capm(0.072, 0.05, matSkin, 0, 1.55, 0));

  /* ---------- 头 ---------- */
  const head = new THREE.Group();
  head.position.set(0, 1.82, 0);
  // 头稍微收一点，避免头身比过于卡通
  head.scale.setScalar(0.93);
  head.add(ball(0.298, matSkin, 0, 0, 0, 1, 1.0, 0.97));

  // 帽冠拆成前后两片：前沿停在眉毛上方，后沿压到后脑勺，
  // 这样从背后看是一顶完整的帽子，而不是"棕球 + 白顶"
  const capFront = new THREE.Mesh(
    new THREE.SphereGeometry(0.316, 26, 16, Math.PI, Math.PI, 0, Math.PI * 0.46),
    matCapW
  );
  capFront.castShadow = true;
  head.add(capFront);
  const capBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.316, 26, 16, 0, Math.PI, 0, Math.PI * 0.60),
    matCapW
  );
  capBack.castShadow = true;
  head.add(capBack);
  // 录屏里从背后看是"白色帽身 + 头顶后上方压着一块红"：
  // 像毛线帽翻折出来的红色边，不是棒球帽檐
  const capRed = ball(0.172, matCapR, 0, 0.258, 0.062, 1.12, 0.42, 1.02);
  capRed.rotation.x = 0.24;
  head.add(capRed);
  // 帽顶扣
  head.add(ball(0.038, matCapW, 0, 0.318, 0.02, 1, 0.85, 1));
  // 后脑头发：只在帽子下沿露出一圈
  const napeHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.303, 24, 16, -Math.PI * 0.16, Math.PI * 1.32, Math.PI * 0.50, Math.PI * 0.29),
    matHair
  );
  napeHair.castShadow = true;
  head.add(napeHair);
  // 鬓角
  head.add(ball(0.062, matHair, -0.263, -0.055, -0.075, 0.72, 1.15, 0.9));
  head.add(ball(0.062, matHair, 0.263, -0.055, -0.075, 0.72, 1.15, 0.9));
  // 眼睛
  head.add(ball(0.036, matEye, -0.104, -0.072, -0.272, 1, 1.2, 0.6));
  head.add(ball(0.036, matEye, 0.104, -0.072, -0.272, 1, 1.2, 0.6));
  g.add(head);

  /* ---------- 手臂（肩 + 肘） ---------- */
  const mkArm = side => {
    const sh = new THREE.Group();
    // 肩点外移，让手臂能从躯干两侧露出来（原来被躯干吃掉了一半）
    sh.position.set(side * 0.272, 1.385, 0);
    sh.add(ball(0.086, matHoodie, 0, 0, 0));
    sh.add(capm(0.076, 0.14, matHoodie, 0, -0.11, 0));
    const el = new THREE.Group();
    el.position.set(0, -0.22, 0);
    el.add(capm(0.068, 0.13, matHoodie, 0, -0.10, 0));
    el.add(tor(0.066, 0.019, matDenim, 0, -0.155, 0, Math.PI / 2));
    // 手掌：掌 + 拇指，比单个球更像手
    el.add(ball(0.074, matGlove, 0, -0.215, 0, 1, 0.92, 1.1));
    el.add(ball(0.033, matGlove, side * 0.052, -0.198, -0.030, 0.9, 0.9, 1.25));
    sh.add(el);
    g.add(sh);
    return { sh, el };
  };

  /* ---------- 腿（胯 + 膝） ---------- */
  const mkLeg = side => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.118, 0.86, 0);
    hip.add(capm(0.089, 0.20, matJeans, 0, -0.15, 0));
    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    knee.add(capm(0.079, 0.20, matJeans, 0, -0.18, 0));
    // 脚踝单独成组：脚掌能随步态压/翘，落地那一下才看得出"蹬地"
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.40, 0);
    const shoe = new THREE.Mesh(capGeo2(0.085, 0.11), matShoeG);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.02, -0.05);
    shoe.castShadow = true;
    ankle.add(shoe);
    ankle.add(ball(0.072, matShoeR, 0, -0.025, -0.175, 1, 0.85, 0.95));
    ankle.add(ball(0.095, matSole, 0, -0.078, -0.05, 1.06, 0.3, 1.24));
    knee.add(ankle);
    hip.add(knee);
    g.add(hip);
    return { hip, knee, ankle };
  };

  const mats = {
    skin: matSkin, hair: matHair, capW: matCapW, capR: matCapR,
    hoodie: matHoodie, hood: matHood, denim: matDenim, shirt: matShirt,
    jeans: matJeans, shoeG: matShoeG, shoeR: matShoeR, sole: matSole,
    pack: matPack, packDark: matPackDark, glove: matGlove
  };
  return { group: g, armL: mkArm(-1), armR: mkArm(1), legL: mkLeg(-1), legR: mkLeg(1), head, mats };
})();
runnerRoot.add(runner.group);
addOutline(runner.group);
playerGroup.add(runner.group);

/* ---------------- 追捕的警察 ---------------- */
// 原版里开局有个警察在后面追，撞到障碍时扑上来抓人。
// 他站在相机和角色之间（z 为正），所以天生显得比角色大一圈，正好有压迫感
export const shadowCatcher = new THREE.Mesh(
  new THREE.PlaneGeometry(190, 230),
  new THREE.ShadowMaterial({ opacity: 0.34 })
);
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.position.set(0, 0.245, -45);   // 要高于枕木顶面(0.22)，否则影子被枕木切成碎块
shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);

// 落地阴影贴片
export const blob = new THREE.Mesh(
  new THREE.CircleGeometry(0.55, 24),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2;
blob.position.y = 0.25;
scene.add(blob);

/* ---------------- 游戏状态 ---------------- */
