/* 枕木与钢轨 */
import { LANES } from '../core/config.js';
import { scene } from '../core/render.js';

// 枕木（实例化 + 滚动 + 每根颜色微差）：原版枕木"稀而厚"，而且三条轨道各自的
// 枕木之间要露出一条道床，否则整片会连成一条连续的"梯子"
export const SLEEPER_N = 90;
export const SLEEPER_GAP = 3.10;
export const SLEEPER_SPAN = SLEEPER_N * SLEEPER_GAP;
export const sleepers = new THREE.InstancedMesh(
  new THREE.BoxGeometry(2.76, 0.24, 1.15),
  new THREE.MeshLambertMaterial({ color: 0xffffff }),
  SLEEPER_N * 3
);
sleepers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
sleepers.frustumCulled = false;
scene.add(sleepers);

export const sleeperZ = new Float32Array(SLEEPER_N);
for (let i = 0; i < SLEEPER_N; i++) sleeperZ[i] = 12 - i * SLEEPER_GAP;

(function tintSleepers() {
  const col = new THREE.Color();
  for (let i = 0; i < SLEEPER_N * 3; i++) {
    const v = 0.84 + Math.random() * 0.34;
    col.setRGB(0.062 * v, 0.050 * v, 0.045 * v);
    sleepers.setColorAt(i, col);
  }
  sleepers.instanceColor.needsUpdate = true;
})();

// 枕木脚下的接触阴影：原版每根枕木下面都压着一圈暗，少了这个枕木会像"贴"在道床上
export const sleeperShade = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(2.98, 1.42),
  new THREE.MeshBasicMaterial({
    color: 0x140a0e, transparent: true, opacity: 0.26,
    depthWrite: false, blending: THREE.NormalBlending
  }),
  SLEEPER_N * 3
);
sleeperShade.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
sleeperShade.frustumCulled = false;
scene.add(sleeperShade);

export const dummy = new THREE.Object3D();
export const dummyFlat = new THREE.Object3D();
dummyFlat.rotation.x = -Math.PI / 2;
export function layoutSleepers() {
  let idx = 0;
  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < SLEEPER_N; i++) {
      dummy.position.set(LANES[l], 0.11, sleeperZ[i]);
      dummy.updateMatrix();
      sleepers.setMatrixAt(idx, dummy.matrix);

      dummyFlat.position.set(LANES[l], 0.012, sleeperZ[i]);
      dummyFlat.updateMatrix();
      sleeperShade.setMatrixAt(idx, dummyFlat.matrix);
      idx++;
    }
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleeperShade.instanceMatrix.needsUpdate = true;
}
layoutSleepers();

// 钢轨（轨底 + 轨头，做出工字断面感）
// 原版的轨面是浅色细条，压在深色枕木上对比很强，所以轨头提亮、轨底压暗
export const railMat = new THREE.MeshStandardMaterial({ color: 0xded8d2, roughness: 0.5, metalness: 0.10 });
export const railBaseMat = new THREE.MeshStandardMaterial({ color: 0x3a3032, roughness: 0.9, metalness: 0.08 });
export const railBaseGeo = new THREE.BoxGeometry(0.20, 0.05, 560);
export const railHeadGeo = new THREE.BoxGeometry(0.09, 0.07, 560);
for (let i = 0; i < 3; i++) {
  for (const sgn of [-1, 1]) {
    const x = LANES[i] + sgn * 0.99;
    const rb = new THREE.Mesh(railBaseGeo, railBaseMat);
    rb.position.set(x, 0.22, -220);
    scene.add(rb);
    const rh = new THREE.Mesh(railHeadGeo, railMat);
    rh.position.set(x, 0.278, -220);
    scene.add(rh);
  }
}

// 道床两侧边梁（原版是一条深蓝灰的厚边，把道床"框"起来）
