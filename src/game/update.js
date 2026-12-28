/* 每帧主更新 */
import { CAM_Y, CAM_Z, DESPAWN_Z, FLIP_DUR, GRAVITY, INTRO_DUR, JUMP_V, LANES, PLAYER_H, PLAYER_H_SLIDE, SLIDE_TIME, SPEED_MAX, SPEED_START, charCam } from '../core/config.js';
import { camLook, camPos, camera } from '../core/render.js';
import { S, laneLock, player } from '../core/state.js';
import { clamp, damp, lerp, rand } from '../core/util.js';
import { guardRoot, updateGuard } from '../entities/guard.js';
import { activeCoins, activeObs, freeCoin, freeOb } from '../entities/pools.js';
import { blob, playerGroup, runner } from '../entities/runner.js';
import { gameOver, showOver, stumble } from './flow.js';
import { groundHeightAt, hitTest } from '../systems/collision.js';
import { spawnMovingTrain, spawnRow } from '../systems/spawner.js';
import { elCoins, elDist, elScore } from '../ui/hud.js';
import { updateDecor } from '../world/decor.js';
import { gates } from '../world/gates.js';
import { houses, resetHouse } from '../world/houses.js';
import { decor, resetDecor } from '../world/nature.js';
import { snow } from '../world/snow.js';
import { SLEEPER_N, SLEEPER_SPAN, layoutSleepers, sleeperZ } from '../world/track.js';

export function update(dt) {
  S.tGlobal += dt;
  updateDecor(dt, (S.state === 'playing' || S.state === 'crash') ? S.speed * dt : 0);
  updateGuard(dt);

  /* ---- 世界滚动 ---- */
  const moving = S.state === 'playing' || S.state === 'crash';
  if (moving) {
    if (S.state === 'crash') S.speed = damp(S.speed, 0, 6, dt);
    else {
      S.speed = Math.min(SPEED_MAX, SPEED_START + S.travel * 0.013);
      if (S.introT < INTRO_DUR) {
        // 开场从 0.42 倍速起步，镜头拉到位的同时加速 —— 有个"冲出去"的劲
        const e = 1 - Math.pow(1 - clamp(S.introT / INTRO_DUR, 0, 1), 3);
        S.speed = Math.min(S.speed, SPEED_START * (0.42 + 0.58 * e));
      }
      // 被撞那一下会明显掉速，再慢慢提回来
      S.speed *= S.slowMul;
      S.slowMul = damp(S.slowMul, 1, 3.4, dt);
    }

    const dz = S.speed * dt;
    S.travel += dz;

    for (let i = 0; i < SLEEPER_N; i++) {
      sleeperZ[i] += dz;
      if (sleeperZ[i] > 12) sleeperZ[i] -= SLEEPER_SPAN;
    }
    layoutSleepers();

    for (const b of houses) {
      b.mesh.position.z += dz;
      const span = b.row === 1 ? 156 : 228;
      if (b.mesh.position.z > 18) resetHouse(b, b.side, b.mesh.position.z - span);
    }
    for (const a of gates) {
      a.position.z += dz;
      if (a.position.z > 20) a.position.z -= 272;
    }
    for (const d of decor) {
      d.mesh.position.z += dz;
      const span = d.kind === 'lamp' ? 186 : (d.kind === 'tree' ? 198 : 182);
      if (d.mesh.position.z > 16) resetDecor(d, d.mesh.position.z - span);
    }
    for (const sn of snow) {
      sn.mesh.position.z += dz;
      if (sn.mesh.position.z > 16) {
        sn.mesh.position.z -= 340;
        const s = rand(1.4, 4.65);
        sn.mesh.scale.set(s, s * rand(0.5, 1.2), 1);
        sn.mesh.position.x = sn.side * rand(9.7, 16.2);
      }
    }

    // 走廊里车厢是一节贴一节排的，只有最靠近玩家那一节的车头正脸看得见，
    // 后面那些的正脸全被前一节挡住了 —— 整组关掉，省下不少绘制调用
    for (let i = 0; i < activeObs.length; i++) {
      const o = activeObs[i];
      const fp = o.mesh.userData.face;
      if (!fp) continue;
      let covered = false;
      for (let j = 0; j < activeObs.length; j++) {
        const q = activeObs[j];
        if (q === o || q.type !== 'train') continue;
        if (Math.abs(q.mesh.position.x - o.mesh.position.x) > 0.5) continue;
        const dzz = q.mesh.position.z - o.mesh.position.z;
        if (dzz > 8.0 && dzz < 10.8) { covered = true; break; }
      }
      for (let k = 0; k < fp.length; k++) fp[k].visible = !covered;
    }

    for (let i = activeObs.length - 1; i >= 0; i--) {
      const o = activeObs[i];
      o.prevZ = o.mesh.position.z;
      o.mesh.position.z += dz + o.vz * dt;
      if (o.mesh.position.z - o.d / 2 > DESPAWN_Z) {
        freeOb(o);
        activeObs.splice(i, 1);
      }
    }

    for (let i = activeCoins.length - 1; i >= 0; i--) {
      const c = activeCoins[i];
      c.prevZ = c.mesh.position.z;
      c.mesh.position.z += dz;
      c.spin += dt * 4.5;
      c.mesh.rotation.y = c.spin;
      c.mesh.position.y = c.baseY + Math.sin(S.tGlobal * 3 + c.spin) * 0.08;
      // 金币一过玩家就收：留在 z>3 会被镜头怼到脸上，变成一团糊掉的金光
      if (c.mesh.position.z > 3.0) {
        freeCoin(c);
        activeCoins.splice(i, 1);
      }
    }

    // 迎面火车按时间排，不受"行"的节奏影响 —— 录屏里它们是穿插在行与行之间的
    for (let i = 0; i < 3; i++) if (laneLock[i] > 0) laneLock[i] -= dt;
    if (S.state === 'playing' && !S.noSpawn) {
      // 迎面火车只在开阔段放：走廊段两道都是墙，硬塞进来会把唯一的缝堵死
      if (S.sect === 'open' && S.mtBudget > 0) {
        S.mtTimer -= dt;
        if (S.mtTimer <= 0) {
          // 一次来 1~2 列；成对时更像录屏里两条道同时冲过来
          const want = Math.random() < 0.45 ? 2 : 1;
          if (spawnMovingTrain(want) > 0) {
            S.mtBudget--;
            S.mtTimer = rand(1.7, 2.6);
          } else {
            S.mtTimer = 0.55;      // 暂时没有空道，过一会儿再试
          }
        }
      }
      S.spawnTimer -= dt;
      if (S.spawnTimer <= 0) spawnRow();
    }
  }

  /* ---- 玩家 ---- */
  if (moving) {
    player.x = damp(player.x, LANES[player.lane], 13, dt);
    playerGroup.position.x = player.x;

    if (S.state === 'playing') {
      S.jumpBuf = Math.max(0, S.jumpBuf - dt);
      S.slideBuf = Math.max(0, S.slideBuf - dt);

      if (S.jumpBuf > 0 && player.onGround && !player.sliding) {
        player.vy = JUMP_V;
        player.onGround = false;
        player.flipT = 0;        // 起跳瞬间开始空翻
        player.landT = 0;
        S.jumpBuf = 0;
      }
      if (S.slideBuf > 0 && !player.sliding) {
        player.sliding = true;
        player.slideT = SLIDE_TIME;
        S.slideBuf = 0;
        if (!player.onGround) player.vy = Math.min(player.vy, -28);
      }
      if (player.sliding) {
        player.slideT -= dt;
        if (player.slideT <= 0) player.sliding = false;
      }
    }

    // 脚下的地面：平地 0、坡道上逐渐升高、车顶 2.9
    const gnd = groundHeightAt(player.x, 0, player.y);
    if (player.onGround) {
      if (gnd > player.y) {
        // 上坡：限速抬升，免得从侧面蹭进坡道时人一下弹上去
        player.y = Math.min(gnd, player.y + 45 * dt);
      } else if (gnd > player.y - 1.2) {
        player.y = gnd;                 // 平路 / 下坡：直接贴地
      } else {
        player.onGround = false;        // 脚下地面塌了（车尾跑过去），开始下落
      }
    }
    if (!player.onGround) {
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;
      if (player.y <= gnd) {
        player.y = gnd; player.vy = 0; player.onGround = true;
        player.landT = 0.17;    // 落地缓冲：膝盖沉一下
        player.flipT = 0;
      }
    }
    playerGroup.position.y = player.y;
    player.height = player.sliding ? PLAYER_H_SLIDE : PLAYER_H;

    /* 模型姿态 */
    const rg = runner.group;
    const d = (o, t, k) => { o.rotation.x = damp(o.rotation.x, t, k || 14, dt); };
    const dz = (o, t, k) => { o.rotation.z = damp(o.rotation.z, t, k || 14, dt); };

    // 空中累计时间 → 前空翻进度（落地前正好转完一整圈）
    if (!player.onGround && S.state === 'playing') player.flipT += dt;
    const fk = clamp(player.flipT / FLIP_DUR, 0, 1);
    const fe = fk * fk * (3 - 2 * fk);      // smoothstep：起翻和收尾都缓一点，中段转得快
    if (player.landT > 0) player.landT -= dt;

    if (S.state === 'crash') {
      // 往前扑倒，而不是横着躺下——横躺看着像模型翻了
      rg.scale.y = damp(rg.scale.y, 1, 20, dt);
      rg.rotation.x = damp(rg.rotation.x, -1.42, 9, dt);
      rg.rotation.z = damp(rg.rotation.z, 0.14, 9, dt);
      rg.position.y = damp(rg.position.y, 0.18, 9, dt);
      rg.position.z = damp(rg.position.z, -0.25, 9, dt);
      dz(runner.armL.sh, -0.34, 9); dz(runner.armR.sh, 0.34, 9);
    } else if (!player.onGround) {
      /* 前空翻：绕 X 轴负方向整转一圈 —— 头先扎下去，再翻回脚下。
         旋转中心取重心而不是脚底，否则翻到一半头会直接扎进地面 */
      rg.scale.y = damp(rg.scale.y, 1, 20, dt);
      const th = -Math.PI * 2 * fe;
      const hp = 0.95;
      rg.rotation.x = th;
      rg.rotation.z = damp(rg.rotation.z, 0, 18, dt);
      rg.position.y = hp - hp * Math.cos(th);
      rg.position.z = -hp * Math.sin(th);
      // 翻的时候双臂张开保持平衡（录屏里就是这样），双腿微屈收起
      d(runner.legL.hip, -0.92, 16); d(runner.legL.knee, -1.20, 16);
      d(runner.legR.hip, -0.50, 16); d(runner.legR.knee, -0.98, 16);
      d(runner.legL.ankle, 0.34, 16); d(runner.legR.ankle, 0.34, 16);
      d(runner.armL.sh, -0.28, 14); d(runner.armL.el, -0.26, 14);
      d(runner.armR.sh, -0.28, 14); d(runner.armR.el, -0.26, 14);
      dz(runner.armL.sh, -1.28, 14); dz(runner.armR.sh, 1.28, 14);
      d(runner.head, -0.16, 14);
    } else if (player.sliding) {
      /* 滑铲：身体向后仰倒（正角度才是后仰，负角度是前扑），
         前腿贴着地面伸出去、后腿屈膝收在身下，双臂张开撑住平衡 */
      rg.scale.y = damp(rg.scale.y, 1, 20, dt);
      rg.rotation.x = damp(rg.rotation.x, 0.72, 17, dt);
      rg.rotation.z = damp(rg.rotation.z, 0, 18, dt);
      rg.position.z = damp(rg.position.z, 0, 18, dt);
      rg.position.y = damp(rg.position.y, 0, 18, dt);
      // hip 正角度才是"腿向前"；身体已经后仰了 0.72，所以这里再补 0.85
      // 才能让前腿贴着地面伸出去（绝对角度约 1.57 = 水平向前）
      d(runner.legL.hip, 0.85, 20); d(runner.legL.knee, -0.12, 20);
      d(runner.legR.hip, 0.45, 20); d(runner.legR.knee, -1.62, 20);
      d(runner.legL.ankle, 0.24, 18); d(runner.legR.ankle, -0.12, 18);
      d(runner.armL.sh, -0.62, 18); d(runner.armL.el, -0.34, 18);
      d(runner.armR.sh, -0.62, 18); d(runner.armR.el, -0.34, 18);
      dz(runner.armL.sh, -1.02, 16); dz(runner.armR.sh, 1.02, 16);
      d(runner.head, 0.32, 16);
    } else {
      /* 奔跑：大腿大摆、后腿折叠踢屁股、手臂反相摆、身体起伏 */
      rg.scale.y = damp(rg.scale.y, 1, 20, dt);
      rg.rotation.x = damp(rg.rotation.x, 0.10, 18, dt);
      rg.rotation.z = damp(rg.rotation.z, 0, 18, dt);
      rg.position.z = damp(rg.position.z, 0, 18, dt);

      player.runPhase += dt * (7.6 + S.speed * 0.30);
      const ph = player.runPhase;
      const s = Math.sin(ph);
      const c = Math.cos(ph);

      // 大腿：向前留得大、向后收得少，重心才不会往后飘
      const fwd = 0.90, back = 0.80;
      runner.legL.hip.rotation.x = s > 0 ? s * fwd : s * back;
      runner.legR.hip.rotation.x = -s > 0 ? -s * fwd : -s * back;
      // 膝盖只能向后折：腿往后摆时折得最狠（脚跟踢屁股），前摆时几乎伸直
      runner.legL.knee.rotation.x = -0.12 - Math.max(0, -s) * 1.56;
      runner.legR.knee.rotation.x = -0.12 - Math.max(0, s) * 1.56;
      // 脚踝：腿后摆时压脚背（蹬地），前摆时勾起来准备落地
      runner.legL.ankle.rotation.x = 0.20 + Math.max(0, -s) * 0.32;
      runner.legR.ankle.rotation.x = 0.20 + Math.max(0, s) * 0.32;

      // 手臂与腿反相，肘部跟着屈
      runner.armL.sh.rotation.x = -s * 1.06;
      runner.armL.el.rotation.x = -0.40 - Math.max(0, -s) * 0.72;
      runner.armR.sh.rotation.x = s * 1.06;
      runner.armR.el.rotation.x = -0.40 - Math.max(0, s) * 0.72;
      dz(runner.armL.sh, -0.26, 16); dz(runner.armR.sh, 0.26, 16);

      // 身体起伏：一个步幅上下两次；落地那一下额外沉一点
      const bob = Math.abs(c) * 0.085;
      const crouch = player.landT > 0 ? (player.landT / 0.17) * 0.13 : 0;
      rg.position.y = bob - crouch;
      runner.head.rotation.x = -0.05 + Math.abs(s) * 0.05;

      // 被撞那一下：身体往前栽、手臂乱抡，跑姿短暂乱掉，看得出是"被逮了一下"
      if (S.stumbleT > 0) {
        const k = clamp(S.stumbleT / 0.62, 0, 1);
        const w = Math.sin(S.stumbleT * 42);
        rg.rotation.x = 0.10 + 0.66 * k;
        runner.armL.sh.rotation.x = -1.55 * k + w * 0.42 * k;
        runner.armR.sh.rotation.x = -1.55 * k - w * 0.42 * k;
        runner.armL.sh.rotation.z = -0.26 - 0.88 * k;
        runner.armR.sh.rotation.z = 0.26 + 0.88 * k;
        runner.head.rotation.x = -0.05 - 0.52 * k;
      }
    }

    // 影子跟着脚下的面走：地面贴地，车顶上就贴车顶
    blob.position.set(player.x, gnd > 0.01 ? gnd + 0.03 : 0.25, 0);
    const k = clamp(1 - (player.y - gnd) / 5, 0.25, 1);
    blob.scale.setScalar(k * 1.15);
    blob.material.opacity = 0.24 * k;

    /* 碰撞 & 金币 */
    if (S.state === 'playing') {
      if (S.invT > 0) S.invT -= dt;
      if (S.stumbleT > 0) S.stumbleT -= dt;

      for (let i = 0; i < activeObs.length; i++) {
        if (S.godMode || S.invT > 0) break;
        const o = activeObs[i];
        if (!hitTest(o)) continue;
        // 已经被追捕者盯上（或者开局那段他还在身后），再撞就是终局；
        // 否则只是被逮住一次，游戏继续
        if (S.hasGuard || S.guardMode === 'intro') gameOver();
        else stumble(o);
        break;
      }
      if (S.state === 'playing') {
        for (let i = activeCoins.length - 1; i >= 0; i--) {
          const c = activeCoins[i];
          const p = c.mesh.position;
          const crossed = !(p.z + 0.45 < -0.85 || c.prevZ - 0.45 > 0.85);
          if (crossed &&
              Math.abs(p.x - player.x) < 0.95 &&
              p.y > player.y - 0.7 && p.y < player.y + player.height + 0.5) {
            S.coinCount++;
            freeCoin(c);
            activeCoins.splice(i, 1);
            elCoins.textContent = S.coinCount;
          }
        }
      }
    }
  }

  /* ---- 计分 ---- */
  if (S.state === 'playing') {
    S.score = Math.floor(S.travel) * 2 + S.coinCount * 15;
    elScore.textContent = S.score;
    elDist.textContent = Math.floor(S.travel);
  }

  /* ---- 崩溃计时 ---- */
  if (S.state === 'crash') {
    S.crashT -= dt;
    if (S.crashT <= 0) showOver();
  }

  /* ---- 相机 ---- */
  const camY = CAM_Y * S.camScale;
  const camZ = CAM_Z * S.camScale;
  camPos.x = damp(camPos.x, player.x * 0.42, 6, dt);
  camPos.y = damp(camPos.y, camY + player.y * 0.38, 6, dt);
  camPos.z = damp(camPos.z, camZ + (S.state === 'crash' ? 0.55 : 0), 4, dt);
  camLook.x = damp(camLook.x, player.x * 0.32, 6, dt);
  camLook.y = damp(camLook.y, 1.82 * S.camScale + player.y * 0.58, 6, dt);

  /* ---- 开场镜头：贴地近景 → 拉高拉远 ---- */
  if (S.introT < INTRO_DUR) {
    S.introT += dt;
    const e = 1 - Math.pow(1 - clamp(S.introT / INTRO_DUR, 0, 1), 3);   // easeOutCubic
    camPos.x = lerp(0, camPos.x, e);
    camPos.y = lerp(1.55, camPos.y, e);
    camPos.z = lerp(3.30, camPos.z, e);
    camLook.x = lerp(0, camLook.x, e);
    camLook.y = lerp(1.82, camLook.y, e);
    camLook.z = lerp(-5.60, camLook.z, e);
  }

  camera.position.copy(camPos);
  if (S.shakeT > 0) {
    S.shakeT -= dt;
    const s = S.shakeT * 0.55;
    camera.position.x += rand(-s, s);
    camera.position.y += rand(-s, s);
  }
  if (charCam) {
    guardRoot.visible = false;
    // 特写机位：站到角色右后方 3 米，看清楚腿和手臂
    camera.position.set(player.x + 2.15, player.y + 2.75, 3.05);
    camera.lookAt(player.x, player.y + 0.85, -0.15);
  } else {
    camera.lookAt(camLook);
  }

  const fovTarget = S.baseFov + clamp((S.speed - SPEED_START) / (SPEED_MAX - SPEED_START), 0, 1) * 9;
  if (S.introT < INTRO_DUR) {
    // 开场用窄视角起步、镜头拉远的同时张开。这里直接写 fov 不走阻尼，
    // 否则阻尼跟不上目标的变化，整段开场视野会一直发闷
    const e = 1 - Math.pow(1 - clamp(S.introT / INTRO_DUR, 0, 1), 3);
    camera.fov = lerp(52, fovTarget, e);
    camera.updateProjectionMatrix();
  } else if (Math.abs(camera.fov - fovTarget) > 0.01) {
    camera.fov = damp(camera.fov, fovTarget, 3, dt);
    camera.updateProjectionMatrix();
  }
}

