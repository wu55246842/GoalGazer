import { simulateRink } from "upstream/physics.ts";
import { colors, ctx, disc, floor, ids, mount, stroke, winner, xy } from "./runtime";

mount(() => {
  const scores = [0, 0];
  const options = ["守门", "迎击", "回防上路", "回防下路", "中路上压", "中路下压", "截击反弹", "原位"];
  function serve(dir) {
    return {
      arenaWidth: 1200,
      arenaHeight: 700,
      paddleRadius: 42,
      puckRadius: 22,
      goalSize: 320,
      leftPlayerId: ids[0],
      puckX: 600,
      puckY: 350,
      puckVx: dir * 600,
      puckVy: 220,
      paddles: Object.fromEntries(
        ids.map((id, i) => [id, { playerId: id, x: i ? 924 : 276, y: 350, vx: 0, vy: 0 }]),
      ),
    };
  }
  let state = serve(1);
  let scored = false;
  const trail = [];
  return {
    frames: 24,
    get finished() {
      return scores.includes(2);
    },
    advance(moves, frame) {
      if (!frame) scored = false;
      if (scored) return;
      const { puckX: x, puckY: y, puckVy: vy } = state;
      ids.forEach((id, i) => {
        const p = state.paddles[id];
        const side = (x) => (i ? 1200 - x : x);
        const [tx, ty] = [
          [side(64), 350],
          [x, y],
          [side(84), 222],
          [side(84), 478],
          [side(510), 202],
          [side(510), 498],
          [side(216), y + vy * 0.12],
          [p.x, p.y],
        ][moves[i]];
        const scale = Math.max(35, Math.hypot(tx - p.x, ty - p.y));
        p.inputX = (tx - p.x) / scale;
        p.inputY = (ty - p.y) / scale;
      });
      trail.push([x, y]);
      if (trail.length > 12) trail.shift();
      Object.assign(state, simulateRink(state, 1 / 60));
      if (state.goal) {
        const scorer = Number(state.goal === "left");
        scores[scorer]++;
        state = serve(scorer ? 1 : -1);
        scored = true;
        trail.length = 0;
      }
    },
    snapshot() {
      const { puckX: x, puckY: y, puckVx: vx, puckVy: vy } = state;
      return {
        rules:
          "球桌1200×700，右下为正。蓝方守左侧，粉方守右侧，门在y=190到510。球拍不能过半场。每步0.4秒。进对方球门得分，先得2分获胜。",
        board: { players: ids.map((id) => xy(state.paddles[id])), puck: [x, y, vx, vy].map(Math.round) },
        options: [options, options],
        scores,
        winner: winner(scores),
        finished: this.finished,
      };
    },
    draw() {
      floor();
      stroke("#59739e", 4, [600, 0], [600, 700]);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#59739e";
      ctx.beginPath();
      ctx.arc(600, 350, 130, 0, 2 * Math.PI);
      ctx.stroke();
      ids.forEach((id, i) => {
        const x = i ? 1190 : 10;
        stroke(colors[i], 10, [600, 10], [x, 10], [x, 190]);
        stroke(colors[i], 10, [600, 690], [x, 690], [x, 510]);
        ctx.beginPath();
        ctx.arc(x, 350, 160, 0, 2 * Math.PI);
        ctx.stroke();
        const p = state.paddles[id];
        disc(p.x, p.y, 42, colors[i]);
        disc(p.x, p.y, 32, "#142142");
        disc(p.x, p.y, 22, colors[i]);
      });
      trail.forEach((p, i) => disc(...p, i + 1, "#ffdf8c66"));
      disc(state.puckX, state.puckY, 22, "#ffda6a");
      disc(state.puckX, state.puckY, 14, "#fff9d9");
    },
  };
});
