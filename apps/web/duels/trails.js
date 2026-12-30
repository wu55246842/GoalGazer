import { evaluateCollisions } from "upstream/collision.ts";
import { pointToCellId } from "upstream/trailGrid.ts";
import { colors, ctx, disc, floor, ids, mount, stroke } from "./runtime";

mount(() => {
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
    y: i ? 425 : 275,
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
    frames: 14,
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
        rules:
          "24×14格，左上[0,0]右下[23,13]。每次相对当前朝向转弯并前进一格。撞墙、光轨或迎头相撞即淘汰。设法围堵对手并活下来。",
        board: riders.map((p) => ({ dir: "上右下左"[p.dir], path: p.path.map(grid) })),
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
