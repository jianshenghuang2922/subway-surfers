/* 松树、岩石、路灯 */
import { scene } from '../core/render.js';
import { rand } from '../core/util.js';

/* ---------------- 松树 / 岩石 / 路灯（随场景滚动） ---------------- */
export const TREE_MAT = new THREE.MeshLambertMaterial({ color: 0x1c4a44 });
export const TREE_MAT2 = new THREE.MeshLambertMaterial({ color: 0x27594f });
export const coneGeo = new THREE.ConeGeometry(1, 1, 7);
export const trunkGeo = new THREE.BoxGeometry(0.3, 1, 0.3);
export const TRUNK_MAT = new THREE.MeshLambertMaterial({ color: 0x2a1e1a });

export const ROCK_MAT = new THREE.MeshLambertMaterial({ color: 0x565a55, flatShading: true });
export const rockGeo = new THREE.IcosahedronGeometry(1, 0);

export const LAMP_MAT = new THREE.MeshLambertMaterial({ color: 0x22403f });
export const LAMP_GLOW = new THREE.MeshBasicMaterial({ color: 0xffd98a });
export const lampPostGeo = new THREE.CylinderGeometry(0.14, 0.20, 5.27, 6);
export const lampBoxGeo = new THREE.BoxGeometry(0.78, 0.93, 0.78);
export const lampCapGeo = new THREE.ConeGeometry(0.65, 0.56, 4);

export const decor = [];
export function resetDecor(d, z) {
  const side = d.side;
  if (d.kind === 'tree') {
    const s = rand(1.55, 2.64);
    d.mesh.scale.set(s, s * rand(1.5, 2.3), s);
    d.mesh.position.set(side * rand(9.9, 14.2), 0, z);
  } else if (d.kind === 'rock') {
    const s = rand(1.1, 2.9);
    d.mesh.scale.set(s * rand(1.0, 1.6), s * rand(0.6, 1.1), s * rand(1.0, 1.6));
    d.mesh.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    d.mesh.position.set(side * rand(9.7, 13.9), 0, z);
  } else {
    d.mesh.position.set(side * 9.55, 0, z);
  }
}
export function makeTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, TRUNK_MAT);
  trunk.scale.set(1, 0.9, 1); trunk.position.y = 0.45;
  const c1 = new THREE.Mesh(coneGeo, TREE_MAT);
  c1.scale.set(1.0, 2.0, 1.0); c1.position.y = 1.6;
  const c2 = new THREE.Mesh(coneGeo, TREE_MAT2);
  c2.scale.set(0.72, 1.5, 0.72); c2.position.y = 2.6;
  g.add(trunk, c1, c2);
  return g;
}
export function makeLamp() {
  const g = new THREE.Group();
  const post = new THREE.Mesh(lampPostGeo, LAMP_MAT); post.position.y = 2.64;
  const box = new THREE.Mesh(lampBoxGeo, LAMP_GLOW); box.position.y = 5.43;
  const cap = new THREE.Mesh(lampCapGeo, LAMP_MAT); cap.position.y = 6.12;
  g.add(post, box, cap);
  return g;
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 9; i++) {
    const m = makeTree();
    const d = { mesh: m, side, kind: 'tree' };
    resetDecor(d, 8 - i * 22);
    scene.add(m); decor.push(d);
  }
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(rockGeo, ROCK_MAT);
    const d = { mesh: m, side, kind: 'rock' };
    resetDecor(d, 2 - i * 26);
    scene.add(m); decor.push(d);
  }
  for (let i = 0; i < 6; i++) {
    const m = makeLamp();
    const d = { mesh: m, side, kind: 'lamp' };
    resetDecor(d, 6 - i * 31);
    scene.add(m); decor.push(d);
  }
}

