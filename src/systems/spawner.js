/* 关卡分段与障碍生成 */
import { DESPAWN_Z, LANES, OB_DEF, SPAWN_Z } from '../core/config.js';
import { S, laneLock, rowStat } from '../core/state.js';
import { pick, rand, randInt, shuffle } from '../core/util.js';
import { RAMP_LAND, TRAIN_COLORS } from '../entities/obstacles.js';
import { activeObs, freeOb, takeCoin, takeOb } from '../entities/pools.js';

export function spawnObstacle(type, lane, z, flip, vz) {
  const o = takeOb(type);
  if (type === 'ramp') S.rampSpawned++;
  o.mesh.position.set(LANES[lane], 0, z);
  o.vz = vz || 0;
  // 坡道转 180° 就是下坡（楔形左右对称，转过来不会变形）
  o.flip = !!flip;
  o.mesh.rotation.y = o.flip ? Math.PI : 0;
  o.prevZ = z;
  if (type === 'train' && o.tint) {
    const c = pick(TRAIN_COLORS);
    o.tint.material.color.setHex(c).multiplyScalar(0.66);
    if (o.bodyTint) o.bodyTint.material.color.setHex(c);
  }
  return o;
}

export function addCoin(x, y, z) {
  const c = takeCoin();
  c.baseY = y;
  c.mesh.position.set(x, y, z);
  c.prevZ = z;
  return c;
}

// 给一整列（可能多节）车厢接坡道：zRear 是车尾、zFront 是车头。
// 顺手在坡面和整条车顶撒金币，等于给玩家画了条"这儿能上去"的路线
export function attachRamps(lane, zRear, zFront) {
  const rd = OB_DEF.ramp.d, rh = OB_DEF.ramp.h, sl = rd - RAMP_LAND;
  const th = OB_DEF.train.h;

  // 车尾上坡：高端齐车顶
  const rz = zRear + rd / 2;
  spawnObstacle('ramp', lane, rz, false);
  for (const t of [0.34, 0.80]) {
    addCoin(LANES[lane], rh * t + 0.95, rz + rd / 2 - sl * t);
  }

  // 车头下坡：反着放，高端贴在车头
  const dz = zFront - rd / 2;
  spawnObstacle('ramp', lane, dz, true);
  for (const t of [0.30, 0.72]) {
    addCoin(LANES[lane], rh * t + 0.95, dz - rd / 2 + sl * t);
  }

  // 金币别铺太密：光晕是加法混合的，三条车道并排时挤在一起会糊成一堵光墙
  for (let z = zRear - 2.6; z > zFront + 2.0; z -= 5.60) {
    addCoin(LANES[lane], th + 0.95, z);
  }
}

// 这条车道现在最靠前（z 最小）的障碍前缘；一条都没有就返回 +Infinity
export function laneFront(lane) {
  const x = LANES[lane];
  let z = Infinity;
  for (let i = 0; i < activeObs.length; i++) {
    const o = activeObs[i];
    if (Math.abs(o.mesh.position.x - x) > 1.6) continue;
    const f = o.mesh.position.z - o.d / 2;
    if (f < z) z = f;
  }
  return z;
}

// 一整列火车：同一条轨道上连着 cars 节车厢，两头各接一段坡道。
// 车顶连成一条长通道，跑上去以后能在顶上待好几秒，而不是一闪而过。
// withRamps=false 时就是纯车厢，返回值只算车厢长度
export function spawnTrainLane(lane, cars, z0, withRamps) {
  const td = OB_DEF.train.d, rd = OB_DEF.ramp.d;
  const want = z0 === undefined ? SPAWN_Z : z0;
  let base = want;

  // 上坡道整段挂在车尾后面（再往后退 8.6 米）。后面空间不够就把整组往前挪，
  // 否则坡道会压到上一行车厢上 —— 玩家踩上去会被瞬间抬到 4.76，判定成撞车
  if (withRamps) {
    const back = base + td / 2 + rd;
    const prev = laneFront(lane);
    if (prev < back + 0.6) base -= (back + 0.6 - prev);
  }

  for (let k = 0; k < cars; k++) {
    const o = spawnObstacle('train', lane, base - k * td);
    // 按车道+节号定色，保证相邻车道颜色一定不同 —— 车顶上换道时靠颜色分辨左右
    if (o.tint) {
      const c = TRAIN_COLORS[(lane * 2 + k) % TRAIN_COLORS.length];
      o.tint.material.color.setHex(c).multiplyScalar(0.66);
      if (o.bodyTint) o.bodyTint.material.color.setHex(c);
    }
  }
  if (withRamps) attachRamps(lane, base + td / 2, base - (cars - 1) * td - td / 2);

  // 返回"从原始生成线到最前端"的长度，下一行按这个长度往后排
  return (want - base) + cars * td + (withRamps ? 2 * rd : 0);
}

// 会开的火车：原版里迎面冲过来的那几列 —— 它们比地面滚得快，
// 会在你还没跑到之前就贴上来，是整关最有压迫感的东西。
// 只在"这条道前方没有静止车厢"的道上生成，并且把这条道锁住几秒，
// 否则它会在自己那条线上追上刚生成的车厢、直接穿模过去
export function spawnMovingTrain(want) {
  S.mtTried++;
  const td = OB_DEF.train.d;
  const z0 = SPAWN_Z - 30;

  // 永远留一条道不放迎面火车：三条道一起冲过来就是必死
  let locked = 0;
  for (let i = 0; i < 3; i++) if (laneLock[i] > 0) locked++;
  const n = Math.min(want || 1, 2, 3 - locked - 1);
  if (n <= 0) return 0;

  const used = [];
  let total = 0;
  for (let k = 0; k < n; k++) {
    let placed = false;
    for (const lane of shuffle([0, 1, 2])) {
      if (used.indexOf(lane) >= 0 || laneLock[lane] > 0) continue;
      // 只有"生成点前方这一段"里的车厢会被快车追上 —— 更远的那些会先跑到
      // 玩家身后被回收，追不上。这条界线由速度反推，所以越跑越快时它也跟着前移
      const danger = (DESPAWN_Z * 13 + S.speed * z0) / (S.speed + 13);
      let clear = true;
      for (let i = 0; i < activeObs.length; i++) {
        const o = activeObs[i];
        if (o.vz) continue;
        if (Math.abs(o.mesh.position.x - LANES[lane]) > 1.6) continue;
        // 这条道上有坡道就整条跳过：快车迟早会追上它，一头扎进坡道里，
        // 玩家正下坡时正好撞在车身上 —— 直接死，一点征兆都没有
        if (o.type === 'ramp') { clear = false; break; }
        if (o.mesh.position.z - o.d / 2 < danger) { clear = false; break; }
      }
      if (!clear) continue;

      const cars = 1 + randInt(2);
      const vz = rand(8, 13);
      for (let c = 0; c < cars; c++) spawnObstacle('train', lane, z0 - c * td, false, vz);
      used.push(lane);
      // 只要车尾越过生成线就可以解锁了：之后新生成的车厢在它后面、
      // 而且比它慢，永远追不上，所以不用锁满整趟
      const rear = -z0 + (cars - 1) * td + td / 2 - Math.abs(SPAWN_Z);
      laneLock[lane] = Math.max(0.7, rear / (S.speed + vz)) + 0.45;
      total += cars * td;
      placed = true;
      break;
    }
    if (!placed) break;
  }

  if (total > 0) { S.mtSpawned++; rowStat.moving++; }
  return total;
}

// 开阔段的一行：矮障碍为主，偶尔来一组静止车厢当路障，
// 迎面火车由外面的计时器单独安排
export function openRow(base) {
  const occ = [0, 0, 0];
  let len = 12;
  const r = Math.random();

  if (r < 0.18) {
    // 一组静止车厢：两道并排（车顶跑酷）或单道堵路
    rowStat.train++;
    const lanes = Math.random() < 0.42 ? pick([[0, 1], [1, 2]]) : [pick([0, 1, 2])];
    const cars = 2 + randInt(2);
    for (const ln of lanes) {
      len = Math.max(len, spawnTrainLane(ln, cars, base, true));
      occ[ln] = 1;
    }
  } else {
    const q = (r - 0.18) / 0.82;
    let cells = [null, null, null];
    if (q < 0.34) {
      rowStat.one++;
      cells[randInt(3)] = pick(['hurdle', 'bar', 'crate']);
    } else if (q < 0.60) {
      rowStat.two++;
      const ls = shuffle([0, 1, 2]).slice(0, 2);
      cells[ls[0]] = pick(['hurdle', 'bar', 'crate']);
      cells[ls[1]] = pick(['hurdle', 'bar', 'crate']);
    } else if (q < 0.80) {
      rowStat.threeH++;
      cells = ['hurdle', 'hurdle', 'hurdle'];
    } else {
      rowStat.threeB++;
      cells = ['bar', 'bar', 'bar'];
    }
    for (let i = 0; i < 3; i++) {
      if (!cells[i] || laneLock[i] > 0) continue;   // 有迎面火车在跑的道要留空
      spawnObstacle(cells[i], i, base);
      occ[i] = 1;
    }
  }

  // 空着的道撒一串金币
  const free = [];
  for (let i = 0; i < 3; i++) if (!occ[i] && laneLock[i] <= 0) free.push(i);
  if (free.length && Math.random() < 0.95) {
    const lane = pick(free);
    const n = 3 + randInt(3);
    for (let k = 0; k < n; k++) addCoin(LANES[lane], 0.95, base + 7.5 + k * 2.95);
  }

  S.spawnTimer = len / S.speed + rand(0.55, 0.85);
  return len;
}

// 走廊段的一行：占住的道连着排车厢，留出的那条缝里放矮障碍和金币
export function corridorRow(base) {
  const td = OB_DEF.train.d;
  const cars = 2 + randInt(2);
  // len 是"这一行占了多长"，必须把坡道算进去：坡道两头各伸出 8.6 米，
  // 少算的话下一行会正好长在坡道里 —— 玩家下坡时会直接撞进那节车厢
  let len = cars * td;

  // 约四分之一的行接坡道：给玩家一个跑上车顶长通道的机会。
  // 车流段不接坡道 —— 坡道是地形，不能跟着车厢一起跑
  // 只要场上有车在跑就不放坡道：快车会从后面追上来，一头扎进坡道里，
  // 玩家下坡时正好撞在它车身上。等它们跑过去再放，最多晚一两秒
  let anyMoving = false;
  for (let i = 0; i < activeObs.length; i++) {
    if (activeObs[i].vz > 0) { anyMoving = true; break; }
  }
  const rampLane = (S.sectVz === 0 && !anyMoving && Math.random() < 0.26) ? pick(S.sectWalls) : -1;
  for (const ln of S.sectWalls) {
    if (ln === rampLane) { len = Math.max(len, spawnTrainLane(ln, cars, base, true)); continue; }
    for (let k = 0; k < cars; k++) spawnObstacle('train', ln, base - k * td, false, S.sectVz);
  }
  rowStat.corridor++;
  if (S.sectVz > 0) rowStat.flow++;

  // 缝里放矮障碍，但必须隔一行才放一个 —— 走廊里行距只有 20 米出头，
  // 连着两行都是栅栏的话，起跳落地就得立刻再起跳，根本来不及
  if (S.cObsCool > 0) S.cObsCool--;
  else if (Math.random() < 0.72) {
    spawnObstacle(pick(['hurdle', 'bar']), S.sectFree, base);
    S.cObsCool = 1;
  }
  // 缝里撒金币；单侧走廊时另一条空道也撒一串，否则整条道空荡荡的
  const coinLanes = [S.sectFree];
  if (S.sectWalls.length === 1) {
    for (let i = 0; i < 3; i++) if (S.sectWalls.indexOf(i) < 0 && i !== S.sectFree) coinLanes.push(i);
  }
  for (const cl of coinLanes) {
    if (Math.random() > 0.9) continue;
    const n = 3 + randInt(3);
    for (let k = 0; k < n; k++) addCoin(LANES[cl], 0.95, base + 7.5 + k * 2.95);
  }

  // 行距按"车厢相对地面的速度"算：车流段的车跑得更快，
  // 生成得也得跟得上，否则墙上会裂出一道道缝
  const rel = S.speed + S.sectVz;
  S.spawnTimer = len / rel + rand(0.02, 0.10);
  return len;
}

// z0 默认是生成线；预铺开场路面时会传一个更近的 z
export function spawnRow(z0) {
  const base = z0 === undefined ? SPAWN_Z : z0;

  /* ---- 段切换 ---- */
  if (S.sectT <= 0) {
    if (S.sect === 'corridor') {
      S.sect = 'open';
      S.sectT = rand(320, 430);
      // 开阔段一开始就排 3~4 列迎面火车：这段是整关最"有车"的地方
      S.mtBudget = 3 + randInt(2);
      S.mtTimer = rand(1.0, 1.9);
    } else {
      let canCorridor = true;
      // 有迎面火车在跑就先别开走廊，等它过去
      for (let i = 0; i < 3; i++) if (laneLock[i] > 0) canCorridor = false;

      if (canCorridor) {
        // 只占一条道的走廊占多数（看着才不闷），两条道夹一条缝的是少数。
        // 两道全占的时候视野只剩一条缝，连着来太久会很难受
        const m = Math.random();
        let walls, free;
        if (m < 0.30) { walls = [pick([0, 2])]; free = 1; }
        else if (m < 0.42) { walls = [0]; free = pick([1, 2]); }
        else if (m < 0.54) { walls = [2]; free = pick([0, 1]); }
        else if (m < 0.80) { walls = [0, 2]; free = 1; }
        else if (m < 0.92) { walls = [0, 1]; free = 2; }
        else { walls = [1, 2]; free = 0; }

        // 车流段：整条道的车厢一起比地面跑得快，会从身边超过去。
        // 只在单侧走廊里开 —— 两侧同时有车呼啸而过太闹，视野也容易糊
        const mvz = (walls.length === 1 && Math.random() < 0.52) ? rand(6, 12) : 0;

        // 车流段开闸前，把占住的道上"刚生成、还没跑近"的静止车厢清掉 ——
        // 它们都在雾里（z < -110），删掉看不出来；不清的话更快的车流会
        // 从后面追上它们，直接穿模过去
        if (mvz > 0) {
          const dc = (DESPAWN_Z * 12 + S.speed * SPAWN_Z) / (S.speed + 12);
          for (let i = activeObs.length - 1; i >= 0; i--) {
            const o = activeObs[i];
            if (o.vz || o.type === 'ramp') continue;
            if (o.mesh.position.z - o.d / 2 > dc) continue;
            let onWall = false;
            for (const ln of walls) if (Math.abs(o.mesh.position.x - LANES[ln]) < 1.6) onWall = true;
            if (!onWall) continue;
            freeOb(o);
            activeObs.splice(i, 1);
          }
        }

        S.sect = 'corridor';
        S.sectT = rand(85, 120);
        S.sectWalls = walls; S.sectFree = free; S.sectVz = mvz;
      }
      if (S.sect !== 'corridor') S.sectT = 45;   // 等迎面火车跑过去再说
    }
  }

  if (S.sect === 'corridor') corridorRow(base);
  else openRow(base);

  // 行距换算成米，从本段剩余长度里扣掉（车流段按车厢自己的速度算）
  S.sectT -= (S.sect === 'corridor' ? S.speed + S.sectVz : S.speed) * S.spawnTimer;
}

/* ---------------- 重置 ---------------- */
