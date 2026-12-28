/* 石头拱门 */
import { scene } from '../core/render.js';

/* ---------------- 石头拱门（替代钢桁架） ---------------- */
export const gates = [];
export const gateMat = new THREE.MeshLambertMaterial({ color: 0x6a6272 });
export const gateDarkMat = new THREE.MeshLambertMaterial({ color: 0x4a4454 });
// 拱门整体抬高到 10.0 以上：相机在 y=5.95、向下俯 14.6°，横梁低于这个高度就会在
// 接近时糊住画面上方。另外顶盖从"大三角屋顶"改成薄檐口 —— 那个三角顶是遮挡的主犯。
export const GATE_H = 12.0;
export const pillarGeo = new THREE.BoxGeometry(2.0, GATE_H, 2.0);
export const lintelGeo = new THREE.BoxGeometry(18.4, 0.9, 1.4);
export const corniceGeo = new THREE.BoxGeometry(19.3, 0.4, 2.2);
for (let i = 0; i < 8; i++) {
  const g = new THREE.Group();
  const p1 = new THREE.Mesh(pillarGeo, gateMat); p1.position.set(-8.42, GATE_H / 2, 0);
  const p2 = new THREE.Mesh(pillarGeo, gateMat); p2.position.set(8.42, GATE_H / 2, 0);
  const lt = new THREE.Mesh(lintelGeo, gateDarkMat); lt.position.set(0, GATE_H + 0.4, 0);
  const cor = new THREE.Mesh(corniceGeo, gateDarkMat); cor.position.set(0, GATE_H + 0.97, 0);
  g.add(p1, p2, lt, cor);
  g.position.z = 16 - i * 34;
  scene.add(g);
  gates.push(g);
}

