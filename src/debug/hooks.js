/* 调试钩子：URL 带参数时跑的自检脚本，见 docs/design.md 的「调试与回归」 */
import { INTRO_DUR } from '../core/config.js';
import { camera, renderer, scene } from '../core/render.js';
import { S, player, rowStat } from '../core/state.js';
import { guardRoot } from '../entities/guard.js';
import { createOb } from '../entities/obstacles.js';
import { activeCoins, activeObs, freeCoin, freeOb } from '../entities/pools.js';
import { playerGroup } from '../entities/runner.js';
import { gameOver, startGame, stumble } from '../game/flow.js';
import { update } from '../game/update.js';
import { groundHeightAt, hitTest } from '../systems/collision.js';
import { saveSave } from '../systems/save.js';
import { spawnObstacle, spawnTrainLane } from '../systems/spawner.js';
import { cardShop } from '../ui/hud.js';
import { applyChar, elMenuAvatar, elMenuCoin, elMenuName, renderChars, renderMenu, renderShop } from '../ui/shop.js';

export function runDebugHooks() {
  // 调试：?ui=buy 模拟"点未解锁角色 → 跳商店 → 购买"整条链路，
  // 结果写进 title，方便无头浏览器验证点击逻辑（截图看不出这些）
  if (/[?&]ui=buy/.test(location.search)) {
    S.wallet = 5000;
    renderMenu();
    const tgt = document.querySelector('.ch-card[data-id="tricky"]');
    if (tgt) tgt.click();
    const shopOpen = !cardShop.classList.contains('hidden');
    const buy = document.querySelector('.buy-btn[data-act="buy"][data-id="tricky"]');
    if (buy) buy.click();
    document.title = 'UI shop=' + shopOpen + ' owned=' + (S.ownedChars.indexOf('tricky') >= 0) +
      ' wallet=' + S.wallet + ' cur=' + S.curChar +
      ' name=' + (elMenuName ? elMenuName.textContent : '-') +
      ' coin=' + (elMenuCoin ? elMenuCoin.textContent : '-');
  }

  // 调试：?ui=reset 清掉本地存档，回到第一次玩的状态
  if (/[?&]ui=reset/.test(location.search)) {
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.indexOf('subway_') === 0) localStorage.removeItem(k);
      });
      S.wallet = 800; S.ownedChars = ['jake']; S.curChar = 'jake'; S.best = 0;
      saveSave();
      applyChar(S.curChar); renderChars(); renderShop(); renderMenu();
    } catch (e) {}
  }

  // 调试：?ui=probe 量头像里小人的实际布局盒，排查被裁的问题
  if (/[?&]ui=probe/.test(location.search)) {
    const box = elMenuAvatar;
    const fig = box && box.querySelector('.ch-fig');
    if (fig) {
      const av = box.getBoundingClientRect();
      const r = fig.getBoundingClientRect();
      const parts = [].map.call(fig.children, s => {
        const b = s.getBoundingClientRect();
        return s.className.replace('f-', '') + ':' + Math.round(b.top - av.top) + '+' +
          Math.round(b.height);
      });
      document.title = 'PROBE av=' + Math.round(av.width) + 'x' + Math.round(av.height) +
        ' fig=' + Math.round(r.width) + 'x' + Math.round(r.height) +
        ' top=' + Math.round(r.top - av.top) + ' | ' + parts.join(' ');
    }
  }
  // 本地调试用：index.html?auto=1 直接开跑，方便截图/自动测试
  // ?ff=N 额外以 1/60 秒步长空跑 N 帧，让截图状态与渲染速度无关
  if (/[?&]auto=1/.test(location.search)) {
    setTimeout(() => {
      startGame();
      if (/[?&]nointro=1/.test(location.search)) S.introT = INTRO_DUR;   // 跳过开场镜头，方便截图
      // ?god=1 撞不死（碰撞判定直接跳过），按键 / 截图测试时用，免得半路被障碍打断
      if (/[?&]god=1/.test(location.search)) S.godMode = true;
      // ?keytest=1 合成键盘事件跑一遍「左移 → 右移×2 → 跳跃」，
      // 走的是真实的 keydown 监听（input.js），用来回归"界面能操作"这条链路
      if (/[?&]keytest=1/.test(location.search)) {
        const fire = key => window.dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true }));
        const run = n => { for (let i = 0; i < n; i++) update(1 / 60); };
        const out = ['b px=' + player.x.toFixed(2)];
        fire('ArrowLeft'); run(30);
        out.push('L px=' + player.x.toFixed(2));
        fire('ArrowRight'); fire('ArrowRight'); run(30);
        out.push('R px=' + player.x.toFixed(2));
        fire('ArrowUp');
        let maxPy = 0, air = false;
        for (let i = 0; i < 40; i++) {
          update(1 / 60);
          if (player.y > maxPy) maxPy = player.y;
          if (!player.onGround) air = true;
        }
        out.push('U maxPy=' + maxPy.toFixed(2) + ' air=' + air);
        document.title = 'KEY ' + out.join(' | ');
        S.state = 'paused';
        renderer.render(scene, camera);
      }
      // ?rampdemo=N 摆一段带坡道的火车组（N=1/2/3 条并排车道），
      // 验证"上坡 → 车顶 → 下坡"，N=2/3 时还能验证车顶上换道
      const rdemo = /[?&]rampdemo=(\d)/.exec(location.search);
      if (rdemo) {
        while (activeObs.length) freeOb(activeObs.pop());
        while (activeCoins.length) freeCoin(activeCoins.pop());
        S.noSpawn = true;
        const n = Math.max(1, Math.min(3, +rdemo[1]));
        const lanes = n === 1 ? [1] : (n === 2 ? [0, 1] : [0, 1, 2]);
        for (const ln of lanes) spawnTrainLane(ln, 3, -14, true);
        player.lane = 1; player.x = 0;
      }
      // ?jumpAt=N / ?slideAt=N 在空跑的第 N 帧触发跳跃/下滑，配合 ?charcam=1 看动作
      const ja = /[?&]jumpAt=(\d+)/.exec(location.search);
      const sa = /[?&]slideAt=(\d+)/.exec(location.search);
      const jumpAt = ja ? +ja[1] : -1;
      const slideAt = sa ? +sa[1] : -1;
      const m = /[?&]ff=(\d+)/.exec(location.search);
      if (m) {
        const n = Math.min(12000, +m[1]);
        for (let i = 0; i < n && S.state === 'playing'; i++) {
          if (i === jumpAt) S.jumpBuf = 0.14;
          if (i === slideAt) S.slideBuf = 0.14;
          update(1 / 60);
        }
        S.state = 'paused';          // 冻结世界，截图状态可复现
        renderer.render(scene, camera);
      }
      // ?ramplog=1 逐步推进并把 py/地面高度/横向位置打成日志，验证上坡→车顶→落地
      // 配 ?swap=1 会在刚上车顶时强制往左换一条道，验证"车顶上换道不掉下去"
      if (/[?&]ramplog=1/.test(location.search)) {
        const out = [];
        const doSwap = /[?&]swap=1/.test(location.search);
        let swapped = false;
        for (let i = 0; i < 900 && S.state === 'playing'; i++) {
          update(1 / 60);
          if (doSwap && !swapped && player.y > 2.5) { player.lane = 0; swapped = true; }
          if (i % 4 === 0) {
            out.push(i + ':' + player.y.toFixed(2) + '/' +
              groundHeightAt(player.x, 0, player.y).toFixed(2) + '/' +
              player.x.toFixed(2) + (player.onGround ? '' : '*'));
          }
        }
        document.title = 'LOG ' + out.join(' ');
        S.state = 'paused';
        renderer.render(scene, camera);
      }
      // ?obdemo=1 摆一排障碍物做样式检查
      if (/[?&]obdemo=1/.test(location.search)) {
        while (activeObs.length) freeOb(activeObs.pop());
        spawnObstacle('hurdle', 0, -5);
        spawnObstacle('bar', 1, -5);
        spawnObstacle('crate', 2, -5);
        spawnObstacle('train', 1, -16);
        S.state = 'paused';
        renderer.render(scene, camera);
      }
      // ?shadow=N 空跑 N 秒，不开无敌以外的任何保护，逐帧检查"本来会撞上"的每一帧，
      // 把玩家当时的高度、脚下地面、肇事障碍记下来。用来查"莫名其妙突然死"。
      // roof 统计"玩家已经在车顶高度还判撞"的帧（这类一定是 bug），
      // mid 统计"贴着车尾被往上抬"的帧（这类是正面撞车，属正常）
      if (/[?&]shadow=(\d+)/.test(location.search)) {
        const secs = Math.min(180, +(/[?&]shadow=(\d+)/.exec(location.search)[1]));
        S.godMode = true;
        let n = 0, ride = 0, climb = 0, maxY = 0, minClimb = 99, sample = '', first = '';
        for (let i = 0; i < secs * 60 && S.state === 'playing'; i++) {
          update(1 / 60);
          for (let k = 0; k < activeObs.length; k++) {
            const o = activeObs[k];
            if (!hitTest(o)) continue;
            n++;
            const g = groundHeightAt(player.x, 0, player.y);
            if (!first) {
              first = 'i' + i + ' ' + o.type + ' py' + player.y.toFixed(2) +
                ' gnd' + g.toFixed(2) + ' oz' + o.mesh.position.z.toFixed(1) +
                ' pz' + o.prevZ.toFixed(1) + ' px' + player.x.toFixed(2);
            }
            // 脚底基本贴在脚下的地形上 = 真的"在上面跑"，这类命中一定是 bug；
            // 脚底明显低于地形 = 正在被车尾的立面往上抬，属于正面撞车，正常
            if (player.y >= g - 0.35 && player.y > 0.4) {
              ride++;
              if (player.y > maxY) {
                maxY = player.y;
                sample = o.type + (o.vz ? 'v' : '') + ' py' + player.y.toFixed(2) +
                  ' gnd' + g.toFixed(2) + ' oz' + o.mesh.position.z.toFixed(1) +
                  ' baseY' + o.baseY.toFixed(2) + ' h' + o.h.toFixed(2) +
                  ' lane' + player.lane;
              }
            } else if (player.y > 0.4) { climb++; if (player.y < minClimb) minClimb = player.y; }
            break;
          }
        }
        document.title = 'SH n=' + n + ' ride=' + ride + ' climb=' + climb +
          ' minClimb=' + minClimb.toFixed(2) + ' maxY=' + maxY.toFixed(2) + ' ' + sample +
          ' | first ' + first + ' tr=' + S.travel.toFixed(0) + ' sp=' + S.speed.toFixed(0);
        S.state = 'paused';
        renderer.render(scene, camera);
      }

      // ?overlap=N 空跑 N 秒，统计"同一车道里坡道和别的障碍在 z 上重叠"的次数。
      // 坡道是地形，重叠意味着玩家下坡时会直接撞进别的障碍里 —— 这种布局不该出现
      if (/[?&]overlap=(\d+)/.test(location.search)) {
        const secs = Math.min(120, +(/[?&]overlap=(\d+)/.exec(location.search)[1]));
        S.godMode = true;
        let hits = 0, worst = 0, sample = '';
        for (let i = 0; i < secs * 60 && S.state === 'playing'; i++) {
          update(1 / 60);
          for (let a = 0; a < activeObs.length; a++) {
            const ra = activeObs[a];
            if (ra.type !== 'ramp') continue;
            for (let b = 0; b < activeObs.length; b++) {
              const ob = activeObs[b];
              if (ob === ra || ob.type === 'ramp') continue;
              if (Math.abs(ob.mesh.position.x - ra.mesh.position.x) > 0.5) continue;
              const ov = Math.min(ra.mesh.position.z + ra.d / 2, ob.mesh.position.z + ob.d / 2) -
                         Math.max(ra.mesh.position.z - ra.d / 2, ob.mesh.position.z - ob.d / 2);
              if (ov > 0.05) {
                hits++;
                if (ov > worst) {
                  worst = ov;
                  sample = (ra.flip ? 'down' : 'up') + '+' + ob.type +
                    (ob.vz ? 'v' + ob.vz.toFixed(0) : '') + '@' + ob.mesh.position.z.toFixed(0);
                }
              }
            }
          }
        }
        document.title = 'OVL hits=' + hits + ' worst=' + worst.toFixed(2) +
          ' ' + sample + ' ramps=' + S.rampSpawned +
          ' tr=' + S.travel.toFixed(0) + ' sp=' + S.speed.toFixed(0);
        S.state = 'paused';
        renderer.render(scene, camera);
      }

      // ?hit=N&hits=K&gap=F 连撞 K 次（每次间隔 F 帧，默认 100），再跑 N 帧冻结。
      // 用来验证"第一次只是被逮住、第二次才结束"；gap 拉大（如 700=11.6 秒）能验证
      // 抓捕者 10 秒后退场、再撞只是重新被逮住
      const hm = /[?&]hit=(\d+)/.exec(location.search);
      if (hm) {
        S.guardMode = 'hidden'; guardRoot.visible = false;   // 先假设开局那段已经跑完
        S.godMode = true;                                    // 别让自然碰撞打乱计数
        const times = +((/[?&]hits=(\d+)/.exec(location.search) || [])[1] || 1);
        const gap = +((/[?&]gap=(\d+)/.exec(location.search) || [])[1] || 100);
        for (let t = 0; t < times; t++) {
          // 走和真实碰撞完全一样的判定
          if (S.hasGuard || S.guardMode === 'intro') gameOver();
          else stumble(null);
          for (let i = 0; i < gap && S.state === 'playing'; i++) update(1 / 60);
        }
        const n = Math.min(180, +hm[1]);
        // 允许在 crash 状态下继续推进，才看得到"警察扑上来"那几帧
        for (let i = 0; i < n && S.state !== 'over'; i++) update(1 / 60);
        document.title = 'HIT state=' + S.state + ' guard=' + S.guardMode +
          ' has=' + S.hasGuard + ' tr=' + S.travel.toFixed(0);
        S.state = 'paused';
        renderer.render(scene, camera);
      }

      // ?gl=N 撞一次后空跑 N 秒，验证抓捕者 10 秒后自动退场
      const glm = /[?&]gl=(\d+(?:\.\d+)?)/.exec(location.search);
      if (glm) {
        S.guardMode = 'hidden'; guardRoot.visible = false;
        S.godMode = true;                     // 空跑期间别被障碍打断
        stumble(null);
        const secs = Math.min(20, +glm[1]);
        for (let i = 0; i < secs * 60 && S.state !== 'over'; i++) update(1 / 60);
        document.title = 'GL t=' + secs + ' guard=' + S.guardMode + ' has=' + S.hasGuard +
          ' life=' + S.guardLife.toFixed(2) + ' vis=' + guardRoot.visible;
        S.state = 'paused';
        renderer.render(scene, camera);
      }

      // ?crash=N 直接触发一次撞击，再跑 N 帧冻结，用来看"警察扑上来抓人"
      const cm = /[?&]crash=(\d+)/.exec(location.search);
      if (cm) {
        gameOver();
        const n = Math.min(120, +cm[1]);
        for (let i = 0; i < n; i++) update(1 / 60);
        S.state = 'paused';
        renderer.render(scene, camera);
      }
      // ?side=1 在玩家左右两条车道各放一列火车（和玩家齐平），用来对着录屏量高度比
      if (/[?&]side=1/.test(location.search)) {
        while (activeObs.length) freeOb(activeObs.pop());
        S.noSpawn = true;
        spawnObstacle('train', 0, 0);
        spawnObstacle('train', 2, 0);
        spawnObstacle('hurdle', 1, -14);
        player.lane = 1; player.x = 0;
        S.state = 'paused';
        renderer.render(scene, camera);
      }
      // ?flowdemo=1 摆一段"车流走廊"+ 一列迎面火车，
      // 用来看车厢之间有没有缝/穿模，以及迎面车的速度感
      if (/[?&]flowdemo=1/.test(location.search)) {
        while (activeObs.length) freeOb(activeObs.pop());
        while (activeCoins.length) freeCoin(activeCoins.pop());
        S.noSpawn = true;
        S.sectVz = 9;
        for (let z = -12; z > -168; z -= 19.2) {
          for (const ln of [0, 2]) {
            for (let k = 0; k < 2; k++) spawnObstacle('train', ln, z - k * 9.6, false, 9);
          }
        }
        spawnObstacle('train', 1, -78, false, 12);
        player.lane = 1; player.x = 0;
      }

      // ?mtrain=1 放一列"会开的火车"，跑 1 秒看它是不是比地面滚得快
      if (/[?&]mtrain=1/.test(location.search)) {
        while (activeObs.length) freeOb(activeObs.pop());
        S.noSpawn = true;
        spawnObstacle('train', 1, -60, false, 12);
        const o0 = activeObs[0];
        const z0 = o0.mesh.position.z;
        for (let i = 0; i < 60; i++) update(1 / 60);
        document.title = 'MT z0=' + z0.toFixed(2) + ' z1=' + o0.mesh.position.z.toFixed(2) +
          ' dz=' + (o0.mesh.position.z - z0).toFixed(2) + ' speed=' + S.speed.toFixed(1);
        S.state = 'paused';
      }
      // ?bbox=1 量一下角色/火车/栅栏的真实视觉包围盒，确认"视觉高度"和"碰撞高度"对得上
      if (/[?&]bbox=1/.test(location.search)) {
        const bb = new THREE.Box3().setFromObject(playerGroup);
        const out = ['player h=' + (bb.max.y - bb.min.y).toFixed(2) +
          ' w=' + (bb.max.x - bb.min.x).toFixed(2) + ' y0=' + bb.min.y.toFixed(2)];
        for (const t of ['train', 'hurdle', 'bar', 'crate', 'ramp']) {
          const m = createOb(t);
          const b2 = new THREE.Box3().setFromObject(m.mesh);
          out.push(t + ' h=' + (b2.max.y - b2.min.y).toFixed(2) +
            ' w=' + (b2.max.x - b2.min.x).toFixed(2));
          scene.remove(m.mesh);
        }
        document.title = 'BBOX ' + out.join(' | ');
      }
      // ?dump=1 把内部状态塞进 document.title，用 --dump-dom 读回来
      if (/[?&]dump=1/.test(location.search)) {
        const o = activeObs.map(a => a.type + '@' +
          a.mesh.position.x.toFixed(1) + ',' + a.mesh.position.z.toFixed(1) +
          (a.vz ? 'v' + a.vz.toFixed(0) : '') +
          (a.mesh.visible ? '' : '!HIDDEN'));
        document.title = 'DBG ' + o.join(' | ') + ' || py=' + player.y.toFixed(2) + ' tr=' + S.travel.toFixed(0) + ' sp=' + S.speed.toFixed(1) +
          ' st=' + S.state + ' has=' + S.hasGuard +
          ' mt=' + S.mtSpawned + '/' + S.mtTried + ' sect=' + S.sect + ':' + S.sectT.toFixed(0) +
          ' vz=' + S.sectVz.toFixed(1) + ' mvOb=' + activeObs.filter(a => a.vz > 0).length +
          ' rows=' + JSON.stringify(rowStat) + ' calls=' + renderer.info.render.calls + ' tris=' + renderer.info.render.triangles;
      }
    }, 60);
  }
}
