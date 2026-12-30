import { mount } from "./runtime";

mount(async (round) => {
  while (!arena) await new Promise((resolve) => setTimeout(resolve, 30));
  net = {
    active: true,
    isHost: true,
    matchStarted: true,
    localId: 0,
    matchId: 1,
    members: [
      { name: "蓝方", character: 0 },
      { name: "粉方", character: 1 },
    ],
    releaseInput() {},
  };
  options.mode = "online";
  arena.input.keyboard.enabled = false;
  arena.humanInput = () => {};
  arena.round = round;
  arena.startRound(false);
  // The upstream 180-second score tiebreak is disabled for survival duels.
  arena.remaining = Infinity;
  const heat = [];
  for (let y = 1; y < ROWS - 1; y++)
    for (let x = 1; x < COLS - 1; x++) {
      if (arena.tileAt(x, y) === 1) continue;
      const edge = Math.min(x, y, COLS - 1 - x, ROWS - 1 - y);
      const angle = Math.atan2(y - ROWS / 2, x - COLS / 2);
      heat.push({ x, y, edge, angle });
    }
  // Rotate the starting edge across replays, identically on both peers.
  heat.sort((a, b) => a.edge - b.edge || (round % 2 ? a.angle - b.angle : b.angle - a.angle));
  let lastScore = 0,
    lastProgress = 0,
    burning = false,
    nextFire = 0;
  const players = arena.players;

  function choices(p) {
    const moves = { 4: "等待" };
    if (p.frozenUntil > arena.tick) return moves;
    DIRS.forEach(([dx, dy], i) => {
      const x = p.x + dx,
        y = p.y + dy;
      if (!arena.tileAt(x, y) && (!arena.bombAt(x, y) || p.glove)) moves[i] = "上右下左"[i];
    });
    if (p.weapon || (p.activeBombs < p.capacity && !arena.bombAt(p.x, p.y))) {
      for (const [i, dir] of Object.entries(moves)) moves[+i + 5] = (p.weapon || "放弹") + "后" + dir;
    }
    return moves;
  }

  // The engine moves a tile in ~142 ms, but we can only issue commands every 200 ms.
  // Check the whole retreat at that cadence, including earlier chain detonations.
  function escape(p, danger, blocked) {
    const stride = Math.ceil(arena.stepDuration(p) / 200) * 200;
    const queue = [{ x: p.x, y: p.y, depth: 0, first: 4 }];
    const seen = new Set([key(p.x, p.y)]);
    if (blocked) seen.add(key(blocked.x, blocked.y));
    for (const cell of queue) {
      const due = danger.get(key(cell.x, cell.y));
      if (due === undefined) return cell.first;
      if (due <= arena.tick + cell.depth * stride + arena.stepDuration(p) / 2 + 25) continue;
      for (const [dir, [dx, dy]] of DIRS.entries()) {
        const x = cell.x + dx,
          y = cell.y + dy,
          k = key(x, y);
        if (seen.has(k) || arena.tileAt(x, y) || arena.bombAt(x, y)) continue;
        seen.add(k);
        queue.push({ x, y, depth: cell.depth + 1, first: cell.depth ? cell.first : dir });
      }
    }
    return null;
  }

  function hazards(extra) {
    const danger = arena.dangerMap(extra);
    for (const b of arena.bombs) {
      if (b.kind === "mine" || b.kind === "gas") danger.set(key(b.x, b.y), arena.tick);
    }
    for (const shot of arena.projectiles) {
      const [dx, dy] = DIRS[shot.dir];
      for (let n = 1; n <= shot.steps; n++) {
        const x = shot.x + n * dx,
          y = shot.y + n * dy;
        if (arena.tileAt(x, y) === 1) break;
        const k = key(x, y);
        danger.set(
          k,
          Math.min(
            danger.get(k) ?? Infinity,
            shot.next + (n - 1) * (shot.kind === "rocket" ? 50 : 4000 / 35),
          ),
        );
        if (arena.tileAt(x, y) === 2 && shot.kind !== "flame") break;
      }
    }
    return danger;
  }

  const aim = [0, 0];
  function grenadeEscape(p, dir) {
    // A throw stops before the first wall or crate, sometimes at the thrower's feet.
    const [dx, dy] = DIRS[dir];
    let { x, y } = p;
    for (let n = 0; n < 2 && !arena.tileAt(x + dx, y + dy); n++) {
      x += dx;
      y += dy;
    }
    if (arena.bombAt(x, y)) return null;
    const landing = { x, y, range: 1, due: arena.tick + 900 };
    return escape(p, hazards(landing), landing);
  }
  // Weapons fire along the facing direction, not along the escape path.
  function shotAt(p, enemy, plan) {
    const options = [];
    for (const [dir, [dx, dy]] of DIRS.entries()) {
      const reach = p.weapon === "rocket" ? 15 : p.weapon === "grenade" ? 2 : 3;
      for (let n = 1; n <= reach; n++) {
        const x = p.x + dx * n,
          y = p.y + dy * n;
        const tile = arena.tileAt(x, y);
        if (tile === 1 || arena.bombAt(x, y)) break;
        const hit = enemy.x === x && enemy.y === y;
        if (hit || tile === 2) {
          if (p.weapon === "rocket" && n <= 2) break;
          if (p.weapon === "ice" && !hit) break;
          options.push({ dir, priority: (hit && plan === 2 ? 20 : 0) - n });
          break;
        }
      }
    }
    return options.sort((a, b) => b.priority - a.priority)[0]?.dir;
  }

  // Observe safe paths without consuming the engine's seeded route RNG.
  function distances(p, enemy, danger) {
    const queue = [{ x: p.x, y: p.y, n: 0 }];
    const seen = new Set([key(p.x, p.y)]);
    let item = null,
      opponent = null;
    for (const { x, y, n } of queue) {
      if (item === null && arena.items.has(key(x, y))) item = n;
      if (x === enemy.x && y === enemy.y) opponent = n;
      if (item !== null && opponent !== null) break;
      for (const [dx, dy] of DIRS) {
        const a = x + dx,
          b = y + dy,
          k = key(a, b);
        if (seen.has(k) || arena.tileAt(a, b) !== 0 || arena.bombAt(a, b) || danger.has(k)) continue;
        seen.add(k);
        queue.push({ x: a, y: b, n: n + 1 });
      }
    }
    return { item, opponent };
  }

  return {
    planCount: 6,
    frames: 8,
    frameMs: 25,
    steer(side, plan, step) {
      const p = players[side],
        enemy = players[1 - side],
        legal = choices(p);
      const danger = hazards();
      const safe = (x, y) => !danger.has(key(x, y)) && !arena.bombAt(x, y);
      const nearBox = (x, y) => DIRS.some(([dx, dy]) => arena.tileAt(x + dx, y + dy) === 2);
      const dist = (x, y) => Math.abs(x - enemy.x) + Math.abs(y - enemy.y);
      const directions = [0, 1, 2, 3].filter((i) => i in legal);
      if (p.move || !directions.length) return 4;
      const next = (i) => [p.x + DIRS[i][0], p.y + DIRS[i][1]];
      if (danger.has(key(p.x, p.y))) {
        const route = escape(p, danger);
        if (route !== null) return route;
        return directions.find((i) => safe(...next(i))) ?? 4;
      }
      const pickup = (x, y) => arena.items.has(key(x, y));
      const chase = (x, y) => dist(x, y) <= 1;
      const center = (x, y) => Math.abs(x - (COLS - 1) / 2) + Math.abs(y - (ROWS - 1) / 2) <= 1;
      const choke = (x, y) =>
        dist(x, y) <= 3 && DIRS.filter(([dx, dy]) => !arena.tileAt(x + dx, y + dy)).length === 2;
      // Intercept at a narrow passage or hold the interior. Clear crates only
      // if the preferred position cannot be reached or the enemy is in range.
      const inRange = dist(p.x, p.y) <= p.range + 1;
      if (plan >= 4 && !inRange) {
        const goal = plan === 4 ? choke : center;
        if (plan === 5 && goal(p.x, p.y)) return 4;
        if (!goal(p.x, p.y)) {
          const move = arena.route(p, goal, danger)?.[0];
          if (directions.includes(move) && safe(...next(move))) return move;
        }
      }
      const targets = [
        [nearBox, pickup, chase],
        [pickup, nearBox, chase],
        [chase, pickup, nearBox],
        [pickup, nearBox, chase],
        [choke, chase, nearBox],
        [center, nearBox, pickup],
      ][plan];
      const loot = directions.find((i) => pickup(...next(i)) && safe(...next(i)));
      if (loot !== undefined && (plan === 1 || plan === 3)) return loot;
      const attack = inRange || (plan === 4 && choke(p.x, p.y));
      if (9 in legal && (plan !== 3 || step % 4 === 0)) {
        const weapon = p.weapon;
        if (weapon && !["mine", "gas"].includes(weapon)) {
          const dir = shotAt(p, enemy, plan);
          if (dir !== undefined) {
            aim[side] = dir;
            // Retreat sideways or backwards. Never follow a live projectile.
            if (weapon === "grenade") {
              const retreat = grenadeEscape(p, dir);
              if (retreat !== null) return 5 + retreat;
            } else {
              const retreat = directions.find((i) => i !== dir && safe(...next(i)));
              return 5 + (retreat ?? 4);
            }
          }
        } else if (nearBox(p.x, p.y) || attack) {
          const extra = { x: p.x, y: p.y, range: p.range, due: arena.tick + 60000 / 35 };
          const route = escape(p, hazards(extra));
          if (route !== null && route + 5 in legal) return route + 5;
        }
      }
      if (loot !== undefined) return loot;
      for (const target of targets) {
        const move = arena.route(p, target, danger)?.[0];
        if (directions.includes(move) && safe(...next(move))) return move;
      }
      return directions.find((i) => safe(...next(i))) ?? 4;
    },
    get finished() {
      return arena.phase === "result";
    },
    advance(moves, frame) {
      if (frame === 0)
        players.forEach((p, i) => {
          const dir = moves[i] % 5;
          if (moves[i] >= 5 && p.weapon) p.dir = aim[i];
          if (moves[i] >= 5) arena.placeBomb(p);
          if (dir !== 4) arena.tryMove(p, dir);
        });
      // Once scoring stalls, close off one cell at a time using the engine's
      // own flame physics. A hit, never the clock or score, decides survival.
      const score = players[0].score + players[1].score;
      if (score !== lastScore) {
        lastScore = score;
        lastProgress = arena.tick;
      }
      if (arena.tick - lastProgress >= 15000) burning = true;
      if (burning && heat.length && arena.tick >= nextFire) {
        const { x, y } = heat.shift();
        arena.addFlame(x, y, -1, "fire", Infinity);
        nextFire = arena.tick + 400;
      }
      arena.update(0, 25, true);
    },
    snapshot() {
      const d = hazards();
      const paths = players.map((p, i) => distances(p, players[1 - i], d));
      return {
        burning,
        loot: paths.map((path) => path.item !== null),
        hints: players.map((p, i) => {
          const boxes = DIRS.filter(([u, v]) => arena.tileAt(p.x + u, p.y + v) === 2).length;
          const center = Math.abs(p.x - (COLS - 1) / 2) + Math.abs(p.y - (ROWS - 1) / 2);
          const { opponent, item } = paths[i];
          return [
            "foe" + (opponent ?? " blocked"),
            "boxes" + boxes,
            item === null ? "no loot" : "loot" + item,
            "range" + p.range,
            "center" + center,
            p.weapon,
            burning && "shrinking",
            d.has(key(p.x, p.y)) && "danger",
          ]
            .filter(Boolean)
            .join(" ");
        }),
        options: players.map(choices),
        scores: players.map((p) => p.score),
        finished: this.finished,
        winner: arena.winnerId ?? -1,
      };
    },
  };
});
