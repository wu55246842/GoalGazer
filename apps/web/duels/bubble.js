import { mount, xy } from "./runtime";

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
    frames: 20,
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
        rules:
          "15×13格，左上为[0,0]，右下为正。0空地1墙2箱。每步0.5秒，炸弹约1.7秒十字爆炸。炸箱得分，收道具，优先避开爆炸和火焰，消灭对手。",
        board: {
          map: arena.map.map((row) => row.join("")),
          players: players.map((p) => ({
            xy: xy(p),
            range: p.range,
            lives: p.lives,
            shield: p.shield,
            weapon: p.weapon,
          })),
          bombs: arena.bombs.map((b) => [b.x, b.y, b.range, Math.round(b.due - arena.tick), b.kind]),
          flames: arena.flames.map(xy),
          items: [...arena.items.values()].map((p) => [p.x, p.y, p.type]),
        },
        options: players.map(choices),
        scores: players.map((p) => p.score),
        finished: this.finished,
        winner: arena.winnerId ?? -1,
      };
    },
  };
});
