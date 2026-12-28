/* 追捕者（警察 + 警犬）与状态机 */
import { GUARD_X, GUARD_Z } from '../core/config.js';
import { scene } from '../core/render.js';
import { S, player } from '../core/state.js';
import { clamp, damp } from '../core/util.js';
import { addOutline, mkOutlineMat } from './outline.js';
import { capGeo2, sphereGeo } from './runner.js';
import { showToast } from '../ui/hud.js';

export const OUTLINE_MAT_GUARD = mkOutlineMat(0.030, true);

export const guard = (function buildGuard() {
  const g = new THREE.Group();
  const mats = [];
  const M = (c, r) => {
    const m = new THREE.MeshStandardMaterial({
      color: c, roughness: r === undefined ? 0.85 : r,
      transparent: true, opacity: 1
    });
    mats.push(m);
    return m;
  };

  const matCoat  = M(0x474d64, 0.84);   // 深灰蓝呢大衣（对齐录屏里的警察）
  const matCoatD = M(0x2e3244, 0.86);   // 暗部 / 裤子
  const matShirt = M(0xadc7e0, 0.86);   // 浅蓝衬衫
  const matSkin  = M(0xe9b68c, 0.90);
  const matMous  = M(0x53381f, 0.95);   // 大胡子
  const matCap   = M(0x363a4e, 0.80);
  const matBrim  = M(0x1b2334, 0.60);
  const matGold  = M(0xd7ac48, 0.42);
  const matBelt  = M(0x3b2a1a, 0.90);
  const matBoot  = M(0x24242e, 0.70);
  const matEye   = new THREE.MeshBasicMaterial({ color: 0x201408, transparent: true, opacity: 1 });
  mats.push(matEye);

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
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };

  /* ---------- 胯 / 大肚子 ---------- */
  g.add(ball(0.235, matCoatD, 0, 0.86, 0, 1.06, 0.74, 0.94));
  g.add(ball(0.285, matCoat, 0, 1.10, 0, 1.06, 0.99, 0.97));      // 啤酒肚
  g.add(ball(0.255, matCoat, 0, 1.41, 0, 1.10, 0.88, 0.88));      // 胸
  g.add(ball(0.262, matCoat, 0, 1.47, 0, 1.14, 0.50, 0.82));      // 肩线
  g.add(ball(0.205, matShirt, 0, 1.42, -0.105, 0.60, 0.94, 0.72)); // 前襟衬衫

  // 皮带 + 铜扣
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.246, 0.036, 8, 22), matBelt);
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, 0.92, 0);
  belt.scale.set(1.05, 1.05, 1.0);
  g.add(belt);
  g.add(box(0.105, 0.095, 0.035, matGold, 0, 0.92, -0.245));
  // 制服铜扣
  g.add(ball(0.028, matGold, 0, 1.24, -0.252, 1, 1, 0.6));
  g.add(ball(0.028, matGold, 0, 1.36, -0.238, 1, 1, 0.6));
  // 肩章
  g.add(box(0.15, 0.038, 0.135, matGold, -0.245, 1.505, 0));
  g.add(box(0.15, 0.038, 0.135, matGold, 0.245, 1.505, 0));
  // 胸袋
  g.add(box(0.115, 0.10, 0.02, matCoatD, -0.155, 1.34, -0.222));
  g.add(box(0.115, 0.10, 0.02, matCoatD, 0.155, 1.34, -0.222));

  /* ---------- 脖子 / 头 ---------- */
  g.add(capm(0.088, 0.045, matSkin, 0, 1.575, 0));

  const head = new THREE.Group();
  head.position.set(0, 1.80, 0);
  head.scale.setScalar(0.97);
  head.add(ball(0.288, matSkin, 0, 0, 0, 1, 1.0, 0.97));
  // 双下巴 / 腮帮子，脸要方一点才像个中年警察
  head.add(ball(0.145, matSkin, -0.125, -0.135, -0.145, 1.0, 0.85, 1.0));
  head.add(ball(0.145, matSkin, 0.125, -0.135, -0.145, 1.0, 0.85, 1.0));
  // 鼻子
  head.add(ball(0.072, matSkin, 0, -0.005, -0.278, 1, 1.0, 1.1));
  // 大胡子：两撇 + 中间鼻下的一小段
  head.add(ball(0.105, matMous, -0.098, -0.108, -0.228, 1.15, 0.52, 0.82));
  head.add(ball(0.105, matMous, 0.098, -0.108, -0.228, 1.15, 0.52, 0.82));
  head.add(ball(0.052, matMous, 0, -0.088, -0.252, 1.5, 0.5, 0.7));
  // 眼睛 / 眉毛
  head.add(ball(0.030, matEye, -0.098, 0.042, -0.263, 1, 1.15, 0.55));
  head.add(ball(0.030, matEye, 0.098, 0.042, -0.263, 1, 1.15, 0.55));
  head.add(box(0.085, 0.026, 0.03, matMous, -0.100, 0.098, -0.256));
  head.add(box(0.085, 0.026, 0.03, matMous, 0.100, 0.098, -0.256));
  // 耳朵
  head.add(ball(0.058, matSkin, -0.278, -0.005, -0.02, 0.6, 1.0, 0.85));
  head.add(ball(0.058, matSkin, 0.278, -0.005, -0.02, 0.6, 1.0, 0.85));

  // 大檐帽：帽冠 + 帽墙 + 黑帽檐 + 金徽
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.292, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.50),
    matCap
  );
  crown.position.y = 0.028;
  crown.scale.set(1.02, 1.06, 1.02);
  crown.castShadow = true;
  head.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.293, 0.299, 0.085, 26), matBrim);
  band.position.y = 0.055;
  head.add(band);
  const brim = ball(0.192, matBrim, 0, 0.070, -0.232, 1.46, 0.15, 0.98);
  brim.rotation.x = 0.20;
  head.add(brim);
  head.add(box(0.078, 0.090, 0.032, matGold, 0, 0.215, -0.222));
  head.add(ball(0.034, matGold, 0, 0.310, 0, 1, 0.7, 1));
  g.add(head);

  /* ---------- 手臂（肩 + 肘） ---------- */
  const mkArm = side => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.345, 1.44, 0);   // 肩点外移，否则手臂埋进大衣里看不见
    sh.add(ball(0.098, matCoat, 0, 0, 0));
    sh.add(capm(0.088, 0.16, matCoat, 0, -0.13, 0));
    const el = new THREE.Group();
    el.position.set(0, -0.26, 0);
    el.add(capm(0.080, 0.15, matCoat, 0, -0.11, 0));
    el.add(ball(0.052, matShirt, 0, -0.225, 0, 1.1, 0.5, 1.1));   // 袖口露出的衬衫
    el.add(ball(0.082, matSkin, 0, -0.285, 0, 1, 0.92, 1.1));     // 手
    el.add(ball(0.036, matSkin, side * 0.058, -0.268, -0.032, 0.9, 0.9, 1.25));
    sh.add(el);
    g.add(sh);
    return { sh, el };
  };

  /* ---------- 腿（胯 + 膝） ---------- */
  const mkLeg = side => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.135, 0.84, 0);
    hip.add(capm(0.102, 0.22, matCoatD, 0, -0.16, 0));
    const knee = new THREE.Group();
    knee.position.set(0, -0.36, 0);
    knee.add(capm(0.090, 0.20, matCoatD, 0, -0.18, 0));
    // 皮鞋：靴筒 + 鞋头
    knee.add(box(0.165, 0.13, 0.20, matBoot, 0, -0.375, 0));
    knee.add(ball(0.092, matBoot, 0, -0.415, -0.095, 1.05, 0.72, 1.35));
    hip.add(knee);
    g.add(hip);
    return { hip, knee };
  };

  /* ---------- 警犬（录屏里警察身边一直跟着一条白狗） ---------- */
  const matDog  = M(0xe9e5dd, 0.88);
  const matDogD = M(0xbdb6a9, 0.90);
  const matDogN = M(0x2a2420, 0.70);

  const dogG = new THREE.Group();
  const dogBody = capm(0.138, 0.30, matDog, 0, 0.42, 0.02);
  dogBody.rotation.x = Math.PI / 2;
  dogG.add(dogBody);
  dogG.add(ball(0.148, matDog, 0, 0.43, -0.20, 1, 1, 1));
  dogG.add(ball(0.142, matDog, 0, 0.42, 0.22, 1, 1, 1));
  const dogNeck = capm(0.086, 0.10, matDog, 0, 0.50, -0.28);
  dogNeck.rotation.x = Math.PI / 2 - 0.35;
  dogG.add(dogNeck);
  dogG.add(ball(0.125, matDog, 0, 0.575, -0.395, 1, 0.95, 1.02));
  dogG.add(ball(0.076, matDogD, 0, 0.535, -0.495, 1, 0.82, 1.30));   // 嘴
  dogG.add(ball(0.038, matDogN, 0, 0.552, -0.560, 1, 0.85, 0.9));    // 鼻头
  dogG.add(ball(0.026, matEye, -0.063, 0.612, -0.470, 1, 1.1, 0.6));
  dogG.add(ball(0.026, matEye, 0.063, 0.612, -0.470, 1, 1.1, 0.6));
  // 垂耳
  const earL = ball(0.062, matDogD, -0.092, 0.640, -0.350, 0.55, 1.20, 0.85);
  const earR = ball(0.062, matDogD, 0.092, 0.640, -0.350, 0.55, 1.20, 0.85);
  earL.rotation.z = 0.32; earR.rotation.z = -0.32;
  dogG.add(earL); dogG.add(earR);
  // 尾巴
  const tail = capm(0.034, 0.17, matDog, 0, 0.545, 0.345);
  tail.rotation.x = -0.95;
  dogG.add(tail);

  const dogLegs = [];
  for (const lz of [-0.155, 0.195]) {
    for (const lx of [-0.088, 0.088]) {
      const hip = new THREE.Group();
      hip.position.set(lx, 0.32, lz);
      hip.add(capm(0.040, 0.17, matDogN, 0, -0.10, 0));
      hip.add(ball(0.046, matDog, 0, -0.195, -0.012, 1, 0.72, 1.25));  // 爪
      dogG.add(hip);
      dogLegs.push({ g: hip, ph: (lz < 0 ? 0 : Math.PI) + (lx < 0 ? Math.PI : 0) });
    }
  }
  dogG.position.set(0.96, 0, -0.62);
  dogG.rotation.y = -0.92;   // 侧一点，从背后才看得出是条狗
  dogG.scale.setScalar(1.08);
  g.add(dogG);

  return { group: g, armL: mkArm(-1), armR: mkArm(1), legL: mkLeg(-1), legR: mkLeg(1), head, mats, dogG, dogLegs, tail };
})();

export const guardRoot = new THREE.Group();
guardRoot.scale.setScalar(0.86);   // 相机离得近，缩一点才不会被撑满画面
guardRoot.add(guard.group);
guardRoot.visible = false;
scene.add(guardRoot);
addOutline(guard.group, OUTLINE_MAT_GUARD);

// 抓捕人的状态：hidden / intro（开局追一段）/ chase（逮住过一次，吊在身后）
//               / leave（追了 10 秒没再得手，放弃退场）/ crash（扑上来抓人）
export function updateGuard(dt) {
  // 开场镜头还贴着地的时候他离相机太近，等镜头拉开再放出来
  if (S.guardMode === 'hidden' || (S.guardMode === 'intro' && S.introT < 0.95)) {
    guardRoot.visible = false;
    return;
  }
  guardRoot.visible = true;
  S.guardT += dt;

  if (S.guardMode === 'intro') {
    // 先贴身追 1.05 秒，然后慢慢落后、沉出画面下沿（就是"追丢了"）
    if (S.guardT > 1.05) {
      const k = clamp((S.guardT - 1.05) / 0.78, 0, 1);
      S.guardZ = GUARD_Z + k * k * 4.6;
      S.guardFade = 1 - k * k * k;
      if (k >= 1) { S.guardMode = 'hidden'; guardRoot.visible = false; return; }
    } else {
      S.guardZ = GUARD_Z;
      S.guardFade = clamp(S.guardT / 0.14, 0, 1);   // 淡入，别硬弹出来
    }
    S.guardReach = 0;
  } else if (S.guardMode === 'chase') {
    // 逮住过一次：吊在身后纠缠 GUARD_LIFE 秒，这期间再撞就是终局。
    // 距离和横向都拉开一点，别把角色的腿整个挡住
    S.guardLife -= dt;
    if (S.guardLife <= 0) {
      // 追了 10 秒没得手，放弃 —— 马上解除"再撞就死"的判定，再撞等于重新触发一次
      S.guardMode = 'leave';
      S.guardT = 0;
      S.hasGuard = false;
      showToast('甩掉追捕者了！');
    }
    S.guardZ = GUARD_Z + 0.92;
    S.guardFade = 1;
    S.guardReach = 0.16;      // 手微微前伸，一副随时要扑的架势
  } else if (S.guardMode === 'leave') {
    // 退场：手收回来、边落后边淡出，和开场那段的走法反过来
    const k = clamp(S.guardT / 0.85, 0, 1);
    S.guardZ = GUARD_Z + 0.92 + k * k * 5.4;
    S.guardFade = 1 - k * k;
    S.guardReach = damp(S.guardReach, 0, 14, dt);
    if (k >= 1) { S.guardMode = 'hidden'; guardRoot.visible = false; return; }
  } else {
    // crash：从后面扑上来，双手前伸抓住角色
    const k = clamp(S.guardT / 0.32, 0, 1);
    S.guardZ = GUARD_Z + (1.46 - GUARD_Z) * (k * k);
    S.guardReach = k;
    S.guardFade = 1;
  }

  // 撞车之后人物会往前扑倒，警察停在原地，所以只在跑动时贴着他的横向位置
  const followX = S.guardMode === 'crash' ? player.x * 0.85 : player.x * 0.5;
  // 撞车时也只往中间靠一点，别整个把角色盖住；
  // 追赶状态再往右偏一截，把中间那条视线让出来
  const gx = (S.guardMode === 'chase' || S.guardMode === 'leave') ? GUARD_X + 0.34 : GUARD_X;
  guardRoot.position.set(followX + gx * (1 - S.guardReach * 0.18), 0, S.guardZ);

  // 步频跟着速度走；撞车后（over 界面）站定不动，别在原地踏步
  const run = S.state === 'over' ? 0 : 1;
  S.guardPhase += dt * (9.5 + S.speed * 0.16) * run;
  const s = Math.sin(S.guardPhase) * run;

  guard.legL.hip.rotation.x = s * 0.95;
  guard.legL.knee.rotation.x = Math.max(0, s) * 1.25;
  guard.legR.hip.rotation.x = -s * 0.95;
  guard.legR.knee.rotation.x = Math.max(0, -s) * 1.25;

  // 手臂：平时前后摆；扑上来时张开成"合围"姿势 —— 从背后看，前伸是看不见的，只有横向张开才有剪影
  const rc = S.guardReach;
  guard.armL.sh.rotation.x = -s * 0.85 * (1 - rc) - 0.72 * rc;
  guard.armR.sh.rotation.x = s * 0.85 * (1 - rc) - 0.72 * rc;
  guard.armL.el.rotation.x = -0.50 * (1 - rc) - 0.55 * rc;
  guard.armR.el.rotation.x = -0.50 * (1 - rc) - 0.55 * rc;
  guard.armL.sh.rotation.z = -1.05 * rc;
  guard.armR.sh.rotation.z = 1.05 * rc;

  guard.group.position.y = Math.abs(s) * 0.075;
  guard.group.rotation.z = Math.sin(S.guardPhase * 0.5) * 0.045 * run;
  guard.group.rotation.x = damp(guard.group.rotation.x,
    S.guardMode === 'chase' ? 0.16 : (S.guardMode === 'crash' ? 0.30 : 0), 10, dt);
  guard.group.rotation.x = -0.30 * rc;         // 扑上来时身体前倾

  // 警犬：四条腿交替蹬地，尾巴甩
  const dp = S.guardPhase * 1.3;
  for (const l of guard.dogLegs) l.g.rotation.x = Math.sin(dp + l.ph) * 0.88 * run;
  guard.dogG.position.y = Math.abs(Math.sin(dp)) * 0.07 * run;
  guard.tail.rotation.z = Math.sin(S.guardPhase * 2.4) * 0.38;

  for (const m of guard.mats) m.opacity = S.guardFade;
  OUTLINE_MAT_GUARD.uniforms.uOpacity.value = S.guardFade;
}

