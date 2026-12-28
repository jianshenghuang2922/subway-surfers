/* 四盏灯 */
import { scene } from '../core/render.js';


/* ---------------- 灯光 ---------------- */
scene.add(new THREE.HemisphereLight(0xc0688e, 0x241a28, 1.05));
export const sun = new THREE.DirectionalLight(0xffb490, 0.72);
sun.position.set(-14, 26, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -22;
sun.shadow.camera.right = 22;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -26;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 110;
sun.shadow.bias = -0.0009;
sun.target.position.set(0, 0, -12);
scene.add(sun);
scene.add(sun.target);

export const fill = new THREE.DirectionalLight(0x7a5aa8, 0.30);
fill.position.set(16, 10, -22);
scene.add(fill);

// 轮廓光：从后上方打，让角色边缘有一圈冷光，体积感更强
export const rim = new THREE.DirectionalLight(0xff9a6a, 0.34);
rim.position.set(6, 9, -16);
scene.add(rim);

