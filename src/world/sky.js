/* 天空球与三段渐变着色器 */
import { scene } from '../core/render.js';

/* ---------------- 天空 ---------------- */
(function sky() {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      cTop: { value: new THREE.Color(0x2a0a26) },
      cMid: { value: new THREE.Color(0x7c1542) },
      cBot: { value: new THREE.Color(0xcf4a63) }
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: [
      'uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cBot;',
      'varying vec3 vP;',
      'void main(){',
      '  float h = clamp(normalize(vP).y * 0.5 + 0.5, 0.0, 1.0);',
      '  vec3 c = h < 0.5 ? mix(cBot, cMid, smoothstep(0.36, 0.5, h)) : mix(cMid, cTop, smoothstep(0.5, 0.95, h));',
      '  gl_FragColor = vec4(pow(c, vec3(0.4545)), 1.0);',
      '}'
    ].join('\n')
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  scene.add(m);
})();
