/* 共享可变状态。
   ES 模块导出的绑定是只读的，跨模块赋值只能走对象属性 —— 所以所有会变的量
   统一挂在 S 上，各模块 import { S } 后直接读写 S.xxx。 */

import { GUARD_Z, INTRO_DUR, SPEED_START, PLAYER_H } from './config.js';

export const S = {
  /* 渲染 */
  baseFov: 62, camScale: 1,

  /* 追捕者 */
  guardMode: 'hidden', guardT: 0, guardPhase: 0, guardZ: GUARD_Z,
  guardFade: 1, guardReach: 0, guardLife: 0,
  // 两段式判定：第一次撞只是被追捕者逮住（游戏继续），再撞一次才是终局
  hasGuard: false, stumbleT: 0, invT: 0, slowMul: 1,

  /* 开场动画：镜头从贴地近景拉回正常机位（1.35 秒），期间速度从 0.45 倍起步 */
  introT: INTRO_DUR,

  /* 局内 */
  state: 'ready', speed: SPEED_START, travel: 0, coinCount: 0, score: 0,
  spawnTimer: 1.0, jumpBuf: 0, slideBuf: 0, finalDist: 0, crashT: 0, shakeT: 0,
  noSpawn: false,                     // 调试用：关掉自动生成
  godMode: /[?&]god=1/.test(location.search),   // 调试用：撞不死
  best: 0, toastTimer: 0,

  /* 关卡分段 */
  sect: 'corridor',                   // 'corridor' | 'open'
  sectT: 0,                           // 本段还剩多少米
  sectWalls: [0, 2],                  // corridor 段被车厢占住的车道
  sectFree: 1,                        // corridor 段留出的那条缝
  sectVz: 0,                          // corridor 段车厢自己的速度：>0 就是"车流段"
  mtTimer: 1.6,                       // 距离下一列迎面火车还有多少秒
  mtBudget: 0,                        // 本段开阔路面还能放几列迎面火车
  cObsCool: 0,                        // 走廊缝里的矮障碍冷却：隔一行才放一个
  rampSpawned: 0, mtSpawned: 0, mtTried: 0,

  /* 触屏 */
  tStartX: 0, tStartY: 0, tStartT: 0, tMoved: false,

  /* 存档 */
  wallet: 0, ownedChars: ['jake'], curChar: 'jake',

  /* 主循环 */
  lastT: performance.now(), tGlobal: 0
};

/* 玩家：位置 / 姿态 / 动画相位 */
export const player = {
  lane: 1, x: 0, y: 0, vy: 0,
  onGround: true, sliding: false, slideT: 0,
  height: PLAYER_H, runPhase: 0,
  flipT: 0,      // 起跳后累计的时间，用来驱动前空翻
  landT: 0       // 落地缓冲倒计时
};

/* 生成器统计，?dump=1 会打出来 */
export const rowStat = { one: 0, two: 0, threeH: 0, threeB: 0, train: 0, corridor: 0, flow: 0, moving: 0 };

/* 迎面火车占用某条车道时要锁一段时间：这条道上不能再生成静态车厢，
   否则快车会从后面追上前车、直接穿模过去 */
export const laneLock = [0, 0, 0];
