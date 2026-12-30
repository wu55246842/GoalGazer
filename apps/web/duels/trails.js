import { evaluateCollisions } from "upstream/collision.ts";
import { pointToCellId } from "upstream/trailGrid.ts";
import { colors, ctx, disc, floor, ids, mount, stroke } from "./runtime";

mount((round) => {
  const metrics = { columns: 24, rows: 14, cellSize: 50 };
  const dirs = [
    [0, -50],
    [50, 0],
    [0, 50],
    [-50, 0],
  ];
  const riders = ids.map((playerId, i) => ({
    playerId,
    x: i ? 1025 : 175,
    // Vary the starting lanes on double crashes so identical commands cannot
    // replay the same symmetrical board indefinitely.
    y: round === 1 ? (i ? 425 : 275) : 75 + ((round * (i ? 5 : 7) + (i ? 2 : 0)) % 12) * 50,
    dir: i ? 3 : 1,
    path: [],
  }));
  const occupied = {};
  const cell = (x, y) => pointToCellId(x, y, metrics);
  const grid = ([x, y]) => [Math.floor(x / 50), Math.floor(y / 50)];
  function mark(p) {
    p.path.push([p.x, p.y]);
    occupied[cell(p.x, p.y)] = p.playerId;
  }
  riders.forEach(mark);
  let dead = [false, false],
    result;
  function preview(p, move) {
    const dir = (p.dir + move + 3) % 4;
    const [dx, dy] = dirs[dir];
    return { ...p, dir, nextX: p.x + dx, nextY: p.y + dy };
  }
  return {
    frames: 15,
    steer(side, plan) {
      const p = riders[side],
        other = riders[1 - side];
      // Estimate reachable free space before committing to a corridor.
      function score(m) {
        const { nextX: x, nextY: y } = preview(p, m);
        const first = cell(x, y);
        if (first === null || occupied[first]) return -Infinity;
        const queue = [[x, y]],
          seen = new Set([first]);
        for (const [a, b] of queue) {
          for (const [dx, dy] of dirs) {
            const id = cell(a + dx, b + dy);
            if (id !== null && !occupied[id] && !seen.has(id)) {
              seen.add(id);
              queue.push([a + dx, b + dy]);
            }
          }
        }
        const dist = (Math.abs(x - other.x) + Math.abs(y - other.y)) / 50;
        const room = dirs.filter(
          ([dx, dy]) => cell(x + dx, y + dy) !== null && !occupied[cell(x + dx, y + dy)],
        ).length;
        const bias = plan === 1 ? -dist * 2 : plan === 0 ? room * 3 : m === (plan === 2 ? 0 : 2) ? 3 : 0;
        return seen.size + bias + (m === 1 ? 2 : 0) - (dist === 1 ? 8 : 0);
      }
      const order = side ? [1, 2, 0] : [1, 0, 2];
      return order.map((m) => [m, score(m)]).sort((a, b) => b[1] - a[1])[0][0];
    },
    get finished() {
      return dead.some(Boolean);
    },
    advance(moves, frame) {
      if (!frame) {
        const next = riders.map((p, i) => preview(p, moves[i]));
        const proposals = next.map((p) => ({ ...p, pathCellIds: [cell(p.nextX, p.nextY)], phased: false }));
        const { byPlayerId } = evaluateCollisions(proposals, occupied);
        result = next.map((p) => ({
          ...p,
          crash: !!byPlayerId[p.playerId] || cell(p.nextX, p.nextY) === null,
        }));
      }
      riders.forEach((p, i) => {
        const to = result[i];
        p.dir = to.dir;
        p.x = to.x + ((to.nextX - to.x) * (frame + 1)) / this.frames;
        p.y = to.y + ((to.nextY - to.y) * (frame + 1)) / this.frames;
        if (frame + 1 === this.frames) {
          dead[i] = to.crash;
          if (!dead[i]) mark(p);
        }
      });
    },
    snapshot() {
      const options = riders.map((p) =>
        ["左转", "直行", "右转"].map((dir, m) => {
          const { nextX: x, nextY: y } = preview(p, m);
          return dir + (cell(x, y) === null || occupied[cell(x, y)] ? "·会撞毁" : "");
        }),
      );
      return {
        hints: riders.map(
          (p, i) =>
            "24x14 我" +
            grid([p.x, p.y]) +
            "朝" +
            "上右下左"[p.dir] +
            " 敌" +
            grid([riders[1 - i].x, riders[1 - i].y]) +
            " 附近可走" +
            options[i].filter((s) => !s.includes("撞毁")).join("/"),
        ),
        scores: riders.map((p) => p.path.length - 1),
        options,
        finished: this.finished,
        winner: dead[0] === dead[1] ? -1 : Number(dead[0]),
      };
    },
    draw() {
      floor();
      ctx.strokeStyle = "#7491bd";
      ctx.lineWidth = 6;
      ctx.strokeRect(0, 0, 1200, 700);
      riders.forEach(({ x, y, dir, path }, i) => {
        stroke(colors[i], 13, ...path, [x, y]);
        stroke("#ffffff", 3, ...path, [x, y]);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((dir * Math.PI) / 2);
        disc(0, 0, 19, dead[i] ? "#ffcb45" : colors[i]);
        stroke("#102340", 5, [-9, 5], [0, -7], [9, 5]);
        ctx.restore();
      });
    },
  };
});
