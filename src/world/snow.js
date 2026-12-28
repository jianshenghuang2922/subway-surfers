/* 地面雪块 */
import { scene } from '../core/render.js';
import { rand } from '../core/util.js';

// 地上的雪块
export const snowMat = new THREE.MeshLambertMaterial({ color: 0xb2a2d6 });
export const snowGeo = new THREE.CircleGeometry(1, 7);
export const snow = [];
for (const side of [-1, 1]) {
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(snowGeo, snowMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rand(0, 6.28);
    const s = rand(1.4, 4.65);
    m.scale.set(s, s * rand(0.5, 1.2), 1);
    m.position.set(side * rand(9.7, 16.2), 0.13, 6 - i * 21);
    scene.add(m);
    snow.push({ mesh: m, side });
  }
}

