import { mount } from "./runtime";

mount(async () => {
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
  arena.startRound(true);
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

  return {
    frames: 8,
    frameMs: 25,
    steer(side, plan, step) {
      const p = players[side],
        enemy = players[1 - side],
        legal = choices(p);
      const danger = arena.dangerMap();
      const safe = (x, y) => !danger.has(key(x, y));
      const nearBox = (x, y) => DIRS.some(([dx, dy]) => arena.tileAt(x + dx, y + dy) === 2);
      const dist = (x, y) => Math.abs(x - enemy.x) + Math.abs(y - enemy.y);
      const directions = [0, 1, 2, 3].filter((i) => i in legal);
      if (p.move || !directions.length) return 4;
      const next = (i) => [p.x + DIRS[i][0], p.y + DIRS[i][1]];
      if (!safe(p.x, p.y)) {
        const escape = arena.escapeRoute(p)?.[0];
        if (directions.includes(escape)) return escape;
        return directions.find((i) => safe(...next(i))) ?? directions[0];
      }
      const pickup = (x, y) => arena.items.has(key(x, y));
      const chase = (x, y) => dist(x, y) <= 1;
      const targets = [
        [nearBox, pickup, chase],
        [pickup, nearBox, chase],
        [chase, pickup, nearBox],
        [pickup, nearBox, chase],
      ][plan];
      const loot = directions.find((i) => pickup(...next(i)) && safe(...next(i)));
      if (loot !== undefined && plan === 1) return loot;
      const attack = dist(p.x, p.y) <= p.range + 1;
      if (
        (nearBox(p.x, p.y) || attack) &&
        (plan !== 3 || step % 4 === 0) &&
        directions.some((i) => i + 5 in legal)
      ) {
        const route = arena.escapeRoute(p, { x: p.x, y: p.y, range: p.range, due: arena.tick + 1714 });
        if (route && route.length <= 3 && directions.includes(route[0]) && route[0] + 5 in legal)
          return route[0] + 5;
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
          if (dir !== 4) p.dir = dir;
          if (moves[i] >= 5) arena.placeBomb(p);
          if (dir !== 4) arena.tryMove(p, dir);
        });
      arena.update(0, 25, true);
    },
    snapshot() {
      return {
        hints: players.map((p, i) => {
          const d = arena.dangerMap();
          const nearest = Math.min(
            ...[...arena.items.values()].map((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y)),
          );
          return (
            "敌距" +
            (Math.abs(p.x - players[1 - i].x) + Math.abs(p.y - players[1 - i].y)) +
            " 邻箱" +
            DIRS.filter(([u, v]) => arena.tileAt(p.x + u, p.y + v) === 2).length +
            " 道具距" +
            (Number.isFinite(nearest) ? nearest : "无") +
            " 射程" +
            p.range +
            (d.has(key(p.x, p.y)) ? " 危险" : "")
          );
        }),
        options: players.map(choices),
        scores: players.map((p) => p.score),
        finished: this.finished,
        winner: arena.winnerId ?? -1,
      };
    },
  };
});
