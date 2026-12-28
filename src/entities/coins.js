/* 金币与光晕 */
import { scene } from '../core/render.js';
import { rand } from '../core/util.js';
import { addOutline } from './outline.js';

/* ---------------- 金币 ---------------- */
export const coinTex = (function () {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(46, 44, 6, 64, 64, 64);
  grad.addColorStop(0, '#fff8cc');
  grad.addColorStop(0.55, '#ffcf2a');
  grad.addColorStop(1, '#e08a00');
  g.fillStyle = grad;
  g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
  g.strokeStyle = '#c47a00'; g.lineWidth = 7;
  g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
  g.fillStyle = '#fff6c0';
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
    const r = k % 2 ? 14 : 33;
    const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
    if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
})();

export const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.115, 22);
coinGeo.rotateX(Math.PI / 2);
export const coinMat = new THREE.MeshStandardMaterial({
  map: coinTex, color: 0xffffff,
  roughness: 0.3, metalness: 0.15,
  emissive: 0x9a6400, emissiveIntensity: 0.55
});
// 金币光晕：原版金币外面有一圈很亮的辉光，没有这个金币会显得很"死"
export const glowTex = (function () {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,246,190,1)');
  grad.addColorStop(0.28, 'rgba(255,206,60,.72)');
  grad.addColorStop(0.62, 'rgba(255,170,20,.20)');
  grad.addColorStop(1, 'rgba(255,160,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
})();
export const glowMat = new THREE.SpriteMaterial({
  map: glowTex, color: 0xffffff, transparent: true,
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false
});

export function createCoin() {
  const mesh = new THREE.Mesh(coinGeo, coinMat);
  mesh.castShadow = true;
  addOutline(mesh);
  const glow = new THREE.Sprite(glowMat);
  glow.scale.set(2.05, 2.05, 1);
  mesh.add(glow);
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, active: false, spin: rand(0, 6.28), prevZ: 0, baseY: 0.95 };
}

