/* 卡通描边（反向外壳） */


// 卡通描边：反向外壳，让角色从背景里跳出来
// alpha=true 时走透明通道，供抓捕人淡出用（否则外壳会留一圈黑边不跟着淡）
export const mkOutlineMat = (thick, alpha) => new THREE.ShaderMaterial({
  uniforms: {
    thick: { value: thick },
    uColor: { value: new THREE.Color(0x1b2534) },
    uOpacity: { value: 1 }
  },
  vertexShader: [
    'uniform float thick;',
    'void main(){',
    '  vec3 p = position + normal * thick;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
    '}'
  ].join('\n'),
  fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; void main(){ gl_FragColor = vec4(pow(uColor, vec3(0.4545)), uOpacity); }',
  transparent: !!alpha,
  side: THREE.BackSide
});
export const OUTLINE_MAT = mkOutlineMat(0.028);
// 大体块（木箱 / 火车）用更粗的线，否则 2px 的线在远处等于没有
export const OUTLINE_MAT_BIG = mkOutlineMat(0.062);

// 描边是每个零件多一个背面外壳，零件一多绘制批次就翻倍。
// 细碎装饰（横条、接缝、车灯这种）标 userData.noOutline 跳过，看不出差别但省不少
export function addOutline(root, mat) {
  const OM = mat || OUTLINE_MAT;
  const list = [];
  root.traverse(o => {
    if (o.isMesh && !o.userData.noOutline &&
        o.material !== OUTLINE_MAT && o.material !== OUTLINE_MAT_BIG) list.push(o);
  });
  for (const m of list) {
    const shell = new THREE.Mesh(m.geometry, OM);
    shell.castShadow = false;
    shell.receiveShadow = false;
    m.add(shell);
  }
}
