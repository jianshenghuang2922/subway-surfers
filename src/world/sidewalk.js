/* 人行道、石基、铁栅栏 */
import { scene } from '../core/render.js';

export const curbMat = new THREE.MeshLambertMaterial({ color: 0x2f3444 });
for (const sgn of [-1, 1]) {
  const curb = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.34, 560), curbMat);
  curb.position.set(sgn * 5.42, 0.17, -220);
  scene.add(curb);
}

/* ---------------- 轨道两侧：人行道 + 石基 + 铁栅栏 ---------------- */
export const fenceMat = new THREE.MeshLambertMaterial({ color: 0x14161e });
export const walkMat = new THREE.MeshLambertMaterial({ color: 0x6f6069 });
export const stoneMat = new THREE.MeshLambertMaterial({ color: 0x4b4250 });

export function makeFenceTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = '#0d0f16';
  // 四根竖栏
  for (const x of [4, 20, 36, 52]) {
    g.fillRect(x, 0, 5, 64);
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2.5, -8); g.lineTo(x + 5, 0); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  return t;
}

for (const s of [-1, 1]) {
  // 轨旁人行道
  const walk = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.24, 560), walkMat);
  walk.position.set(s * 6.81, 0.02, -220);
  scene.add(walk);

  // 石基
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.98, 560), stoneMat);
  base.position.set(s * 8.20, 0.49, -220);
  scene.add(base);

  // 铁栅栏（贴图 + alphaTest，比几百根实体柱子便宜太多）
  const fTex = makeFenceTexture();
  fTex.repeat.set(260, 1);
  const fence = new THREE.Mesh(
    new THREE.PlaneGeometry(560, 2.0),
    new THREE.MeshLambertMaterial({ map: fTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })
  );
  fence.position.set(s * 8.20, 1.98, -220);
  fence.rotation.y = Math.PI / 2;
  scene.add(fence);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 560), fenceMat);
  rail.position.set(s * 8.20, 2.98, -220);
  scene.add(rail);
}

