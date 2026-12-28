/* 全局常量：车道 / 速度 / 物理 / 障碍尺寸 / 追捕者 */


/* ---------------- 常量 ---------------- */
// 车道间距按录屏重新标定：原版车道宽约是角色身高的 1.6 倍，角色 2.0 → 3.18
export const LANES = [-3.18, 0, 3.18];
export const SPAWN_Z = -168;
export const DESPAWN_Z = 15;
export const GRAVITY = -42;
export const JUMP_V = 14.0;
export const SLIDE_TIME = 0.62;
export const SPEED_START = 26;
export const SPEED_MAX = 56;
export const PLAYER_H = 2.0;
export const PLAYER_H_SLIDE = 1.05;
// 世界横向放大 1.55 倍后，机位按"角色在画面里占 15% 高度"重新对过录屏
// ?camy=&camz= 是调机位用的临时钩子，改完对着录屏比一眼就够
export const _camy = /[?&]camy=([\d.]+)/.exec(location.search);
export const _camz = /[?&]camz=([\d.]+)/.exec(location.search);
export const CAM_Y = _camy ? parseFloat(_camy[1]) : 5.95;
export const CAM_Z = _camz ? parseFloat(_camz[1]) : 8.40;
/* ---------------- 障碍物工厂 ---------------- */
// 尺寸全部按"碰撞盒"写，视觉体块贴着这些数字长，改尺寸不用动碰撞代码
// 尺寸全部按"碰撞盒"写，视觉体块贴着这些数字长，改尺寸不用动碰撞代码。
// 第八轮把整体放大约 1.2 倍宽、1.3 倍高：原来比原版小一整圈，站到旁边只有半个身子
// 尺寸按录屏重新标定过：原版车厢接近角色两倍高、宽度吃满一条轨道，
// 矮栅栏到角色胸口。玩家身高 2.0，所以火车 4.76（2.38 倍）、栅栏 1.86（0.93 倍）
// 宽度吃满一条车道（车道宽 3.18，只留 0.06 的缝）
export const OB_DEF = {
  hurdle: { w: 3.06, h: 1.86, d: 0.96, baseY: 0 },
  bar: { w: 3.06, h: 0.86, d: 0.66, baseY: 1.76 },
  crate: { w: 2.58, h: 1.98, d: 2.34, baseY: 0 },
  train: { w: 3.06, h: 4.76, d: 9.60, baseY: 0 },
  // 坡道不是"撞到就死"的障碍，是能跑上去的地形：h 就是它高端的高度，
  // 和火车顶一样高，跑完坡道正好接上车顶
  ramp: { w: 3.06, h: 4.76, d: 8.60, baseY: 0 }
};
export const GUARD_Z = 1.95;
export const GUARD_X = 0.62;   // 稍微偏到角色右侧，免得正好挡住他的腿
export const GUARD_LIFE = 10;  // 逮住一次后只在身后纠缠 10 秒，追不上就走了
export const INTRO_DUR = 1.35;
export const FLIP_DUR = 0.58;   // 空翻一圈用多久（略短于滞空的 0.667 秒）
export const charCam = /[?&]charcam=1/.test(location.search);   // 调试用：角色特写机位
