/* 渲染器、场景、相机、视口自适应 */
import { CAM_Y, CAM_Z } from './config.js';
import { S } from './state.js';
import { clamp } from './util.js';

/* ---------------- 渲染器 / 场景 ---------------- */
export const canvas = document.getElementById('game');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if ('outputEncoding' in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8a2a4e, 92, 380);

export const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 950);
camera.position.set(0, CAM_Y, CAM_Z);
camera.lookAt(0, 2.70, -11.0);

// 竖屏 / 窄屏自适应：拉远相机 + 放大视野，保证三条轨道都在画面里
export function fitView() {
  const a = window.innerWidth / window.innerHeight;
  const t = clamp((1.5 - a) / 1.0, 0, 1);
  S.baseFov = 62 + 16 * t;
  S.camScale = 1 + 0.45 * t;
  camera.aspect = a;
  camera.updateProjectionMatrix();
}
fitView();

export const camPos = new THREE.Vector3(0, CAM_Y, CAM_Z);
export const camLook = new THREE.Vector3(0, 1.82, -7.50);
