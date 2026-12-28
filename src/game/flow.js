/* 开局 / 撞击 / 结束 / 暂停 */
import { CAM_Y, CAM_Z, GUARD_LIFE, GUARD_Z, PLAYER_H, SPEED_START } from '../core/config.js';
import { camera } from '../core/render.js';
import { S, laneLock, player } from '../core/state.js';
import { clamp } from '../core/util.js';
import { OUTLINE_MAT_GUARD, guard, guardRoot } from '../entities/guard.js';
import { activeCoins, activeObs, freeCoin, freeOb } from '../entities/pools.js';
import { playerGroup, runner } from '../entities/runner.js';
import { saveSave } from '../systems/save.js';
import { corridorRow } from '../systems/spawner.js';
import { cardOver, cardPause, elCoins, elDist, elScore, elToast, oBest, oCoins, oDist, oScore, showCard, showToast } from '../ui/hud.js';
import { renderMenu, updateWallet } from '../ui/shop.js';
import { SLEEPER_GAP, SLEEPER_N, layoutSleepers, sleeperZ } from '../world/track.js';

export function resetGame() {
  while (activeObs.length) freeOb(activeObs.pop());
  while (activeCoins.length) freeCoin(activeCoins.pop());

  player.lane = 1; player.x = 0; player.y = 0; player.vy = 0;
  player.onGround = true; player.sliding = false; player.slideT = 0;
  player.height = PLAYER_H; player.runPhase = 0;
  player.flipT = 0; player.landT = 0;
  runner.group.rotation.set(0, 0, 0);
  runner.group.scale.set(1, 1, 1);
  runner.group.position.set(0, 0, 0);
  playerGroup.position.set(0, 0, 0);

  S.speed = SPEED_START;
  S.travel = 0; S.coinCount = 0; S.score = 0;
  S.spawnTimer = 0.9; S.jumpBuf = 0; S.slideBuf = 0;
  S.crashT = 0; S.shakeT = 0; S.finalDist = 0;
  S.hasGuard = false; S.stumbleT = 0; S.invT = 0; S.slowMul = 1;
  if (elToast) elToast.classList.remove('show');

  // 开局先来一段单侧车厢：左边一列车贴着跑，右边是房子和栅栏，
  // 一上来就能看清远处 —— 两侧全堵的开局太闷
  S.sect = 'corridor'; S.sectWalls = [0]; S.sectFree = 1; S.sectVz = 0;
  for (let i = 0; i < 3; i++) laneLock[i] = 0;
  S.mtTimer = 1.4; S.mtBudget = 0; S.cObsCool = 4;   // 开局前 90 米先别放障碍，给玩家一点反应时间
  let fz = -12;
  while (fz > -105) fz -= corridorRow(fz);
  S.sectT = 58;         // 开局这段走廊只跑两秒多就换成开阔段

  for (let i = 0; i < SLEEPER_N; i++) sleeperZ[i] = 12 - i * SLEEPER_GAP;
  layoutSleepers();

  // 抓捕人：先藏起来，开局再放出来追
  S.guardMode = 'hidden'; S.guardT = 0; S.guardPhase = 0;
  S.guardZ = GUARD_Z; S.guardFade = 1; S.guardReach = 0; S.guardLife = 0;
  guardRoot.visible = false;
  guard.group.rotation.set(0, 0, 0);
  guard.group.position.set(0, 0, 0);
  for (const m of guard.mats) m.opacity = 1;
  OUTLINE_MAT_GUARD.uniforms.uOpacity.value = 1;

  elScore.textContent = '0';
  elDist.textContent = '0';
  elCoins.textContent = '0';

  camera.position.set(0, CAM_Y * S.camScale, CAM_Z * S.camScale);
}

export function startGame() {
  resetGame();
  S.state = 'playing';
  S.guardMode = 'intro';       // 开局警察从身后追上来
  S.guardT = 0;
  S.introT = 0;                // 触发开场镜头
  showCard(null);
}

// 第一次撞：追捕者扑上来把你摁住，但这一下不致命 —— 爬起来还能接着跑。
// 从这以后他在身后纠缠 10 秒，这 10 秒内再撞就是终局；撑过去他就放弃了
export function stumble(o) {
  S.hasGuard = true;
  S.guardMode = 'chase';
  S.guardT = 0;
  S.guardLife = GUARD_LIFE;
  S.guardFade = 1;
  S.guardReach = 0;
  guardRoot.visible = true;

  S.stumbleT = 0.62;        // 踉跄一下
  S.invT = 1.15;            // 无敌：别让同一个障碍连着触发
  S.slowMul = 0.52;         // 被撞得掉速，再慢慢提回来
  S.shakeT = Math.max(S.shakeT, 0.36);

  // 撞上的那个直接撞飞，否则下一帧人还卡在它里面
  const i = activeObs.indexOf(o);
  if (i >= 0) { freeOb(o); activeObs.splice(i, 1); }

  showToast('追捕者追上来了！10 秒内别再撞');
}

export function gameOver() {
  S.state = 'crash';
  S.hasGuard = true;
  S.finalDist = Math.floor(S.travel);
  // 本局吃到的金币存进钱包，商店里能花
  S.wallet += S.coinCount;
  saveSave();
  updateWallet();
  S.crashT = 0.62;
  S.shakeT = 0.45;
  // 撞上了：警察扑上来抓人
  S.guardMode = 'crash';
  S.guardT = 0;
  S.guardFade = 1;
  guardRoot.visible = true;
  if (S.score > S.best) {
    S.best = S.score;
    saveSave();          // 最高分跟着账号档一起落盘
  }
}

export function showOver() {
  S.state = 'over';
  oScore.textContent = S.score;
  oDist.textContent = S.finalDist;
  oCoins.textContent = S.coinCount;
  oBest.textContent = S.best;
  renderMenu();
  showCard(cardOver);
}

/* ---------------- 输入 ---------------- */
export function moveLane(dir) {
  player.lane = clamp(player.lane + dir, 0, 2);
}
export function doJump() {
  if (S.state !== 'playing') return;
  S.jumpBuf = 0.14;
}
export function doSlide() {
  if (S.state !== 'playing') return;
  S.slideBuf = 0.14;
}
export function togglePause() {
  if (S.state === 'playing') { S.state = 'paused'; showCard(cardPause); }
  else if (S.state === 'paused') { S.state = 'playing'; showCard(null); }
}

