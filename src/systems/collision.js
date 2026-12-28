/* 地形高度与扫掠碰撞 */
import { player } from '../core/state.js';
import { clamp } from '../core/util.js';
import { RAMP_LAND } from '../entities/obstacles.js';
import { activeObs } from '../entities/pools.js';

/* ---------------- 碰撞（扫掠区间，避免高速穿透） ---------------- */
// 脚下地面高度。玩家永远在 z=0，所以只要问"此刻 z=0 处有什么能踩的"
// 车顶 = 车厢高度；坡道 = 沿 z 线性升高。返回最大值（同时压着车和坡道时取高的）
// y 是玩家当前高度：已经在顶上时把横向判定放宽 0.18，
// 相邻两列车顶之间那 0.17 的缝就能跨过去 —— 这是"车顶上换道"的前提
export function groundHeightAt(x, z, y) {
  const wide = y > 1.2 ? 0.26 : 0;
  let h = 0;
  for (let i = 0; i < activeObs.length; i++) {
    const o = activeObs[i];
    if (!o.active) continue;
    const oz = o.mesh.position.z;
    if (z > oz + o.d / 2 || z < oz - o.d / 2) continue;
    const half = o.type === 'ramp' ? o.w / 2 - 0.04 + wide : o.w / 2 - 0.10 + wide;
    if (Math.abs(x - o.mesh.position.x) > half) continue;
    let oh = 0;
    if (o.type === 'train') {
      oh = o.h;
    } else if (o.type === 'ramp') {
      // 上坡：低端在 +z、高端在 -z；下坡反过来。顶端 RAMP_LAND 这一段是平的
      const sl = o.d - RAMP_LAND;
      oh = o.flip
        ? o.h * clamp((z - (oz - o.d / 2)) / sl, 0, 1)
        : o.h * clamp((oz + o.d / 2 - z) / sl, 0, 1);
    }
    if (oh > h) h = oh;
  }
  return h;
}

// 车厢和坡道是"能跑的地形"。坡道高端与车顶同高，但玩家踩上下坡斜面之后，
// 每一帧都会顺着斜面往下掉一截（斜面每前进 1 米就降 0.60 米）；而车厢本身在
// 这一帧里还按上一帧的位置做扫掠 —— 两个时间点错开，玩家脚下就比车顶低了半米，
// 被"脚底低于车顶"这一条判成正面撞车。这就是"下坡起点突然死亡"。
// 容差按这一帧车厢走了多远自适应：一帧之内最多低 0.60×位移，再留 0.40 的余量。
// 玩家从地面起跳最高 14²/(2×42) ≈ 2.33 米，满速时门槛也有 3.7 米以上，
// 所以这条容差不会被拿来从地面穿模，只是把坡道与车顶接缝处那几十厘米补齐
export function hitTest(o) {
  if (o.type === 'ramp') return false;   // 坡道是地形，不是障碍
  const ox = o.mesh.position.x;
  const z = o.mesh.position.z;
  if (z + o.d / 2 < -0.45) return false;
  if (o.prevZ - o.d / 2 > 0.45) return false;
  if (Math.abs(player.x - ox) > 0.31 + o.w / 2) return false;
  const pTop = player.y + player.height;
  const pBot = player.y;
  if (pTop <= o.baseY + 0.06) return false;
  // 车顶：跑在顶上、跨车顶接缝、从车顶滑下坡 —— 都算"在上面"，不算"撞上"
  const rideTol = 0.40 + Math.abs(z - o.prevZ) * 0.65;
  if (o.type === 'train' && pBot >= o.baseY + o.h - rideTol) return false;
  if (pBot >= o.baseY + o.h - 0.06) return false;
  return true;
}

/* ---------------- 主循环 ---------------- */
