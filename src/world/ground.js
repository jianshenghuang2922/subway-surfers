/* 地面与道床 */
import { scene } from '../core/render.js';

/* ---------------- 地面 / 道砟 / 枕木 / 钢轨 ---------------- */
// 城区地面：加一层沥青/水泥斑驳纹理，否则墙后是一整片死板的灰
export const groundTex = (function () {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3f2c3a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 58 + Math.random() * 40 | 0;
    g.fillStyle = 'rgba(' + (v + 10) + ',' + v + ',' + (v + 8) + ',' + (0.10 + Math.random() * 0.20).toFixed(2) + ')';
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, Math.random() * 16 + 3, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = 'rgba(30,20,30,.24)';
    g.lineWidth = Math.random() * 2 + 0.6;
    g.beginPath();
    g.moveTo(Math.random() * 256, Math.random() * 256);
    g.lineTo(Math.random() * 256, Math.random() * 256);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(26, 30);
  t.encoding = THREE.sRGBEncoding;
  return t;
})();

export const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(600, 700),
  new THREE.MeshLambertMaterial({ color: 0xffffff, map: groundTex })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.04, -220);
scene.add(ground);

// 道床：原版是纯色块 + 极淡的明暗过渡，没有写实碎石。这里只保留一点点低频斑驳，
// 否则整条轨道会变成一块塑料板
export const ballastTex = (function () {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#9c8574';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const v = 112 + Math.random() * 30 | 0;
    g.fillStyle = 'rgba(' + v + ',' + (v - 12) + ',' + (v - 14) + ',' + (0.10 + Math.random() * 0.16).toFixed(2) + ')';
    g.beginPath();
    g.arc(Math.random() * 128, Math.random() * 128, Math.random() * 18 + 5, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3.83, 42);
  t.encoding = THREE.sRGBEncoding;
  return t;
})();

export const bed = new THREE.Mesh(
  new THREE.BoxGeometry(10.60, 0.16, 560),
  new THREE.MeshLambertMaterial({ map: ballastTex })
);
bed.position.set(0, -0.08, -220);
scene.add(bed);

