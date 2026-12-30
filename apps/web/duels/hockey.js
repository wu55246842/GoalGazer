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
  let scored = false,
    rallyFrames = 0;
  let rest = 0,
    anchor = [600, 350],
    serves = 0;
  const trail = [];
  return {
    frames: 12,
    steer(side, plan, step) {
      const x = side ? 1200 - state.puckX : state.puckX;
      const vx = side ? -state.puckVx : state.puckVx;
      const y = state.puckY;
      if (x < 105 && (y < 110 || y > 590)) return 0;
      if (x < 230) return 1;
      if (x < 625 && Math.hypot(vx, state.puckVy) < 145) return 1;
      if (plan === 0 && step % 14 < 4 && x < 600) return 1;
      if (plan === 1) return x < 670 ? 1 : y < 350 ? 4 : 5;
      if (plan === 2) {
        // After a deadlock, vary the intercept angle to aim a bank shot.
        if (serves && vx < 0 && x < 540 && step % 5 < 2) return y < 350 ? 2 : 3;
        return vx < 0 ? 6 : x < 520 ? 1 : 0;
      }
      if (plan === 3) return x < 560 ? 1 : y < 350 ? 4 : 5;
      return vx < 0 ? (y < 260 ? 2 : y > 440 ? 3 : 6) : x < 400 ? 1 : 0;
    },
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
      // Release a puck pinned against the rail. A dead puck restarts at centre without a point.
      if (Math.hypot(state.puckX - anchor[0], state.puckY - anchor[1]) > 42) {
        anchor = [state.puckX, state.puckY];
        rest = 0;
      }
      if (!state.goal && (++rest >= 90 || ++rallyFrames >= 1800)) {
        rallyFrames = 0;
        rest = 0;
        serves++;
        state = serve(serves % 2 ? -1 : 1);
        // Vary both angle and speed to break repeated symmetric interceptions.
        state.goalSize = Math.min(560, 320 + 60 * serves);
        state.puckVx = Math.sign(state.puckVx) * (760 + ((serves * 173) % 500));
        state.puckVy = 160 + ((serves * 137) % 330);
        if (serves % 3) state.puckVy *= -1;
        trail.length = 0;
        scored = true;
      }
      if (state.goal) {
        const scorer = Number(state.goal === "left");
        scores[scorer]++;
        serves = 0;
        rallyFrames = 0;
        rest = 0;
        state = serve(scorer ? 1 : -1);
        scored = true;
        trail.length = 0;
      }
    },
    snapshot() {
      const { puckX: x, puckY: y, puckVx: vx, puckVy: vy } = state;
      return {
        hints: ids.map(
          (id, i) =>
            "我守" +
            (i ? "右" : "左") +
            " 球门" +
            state.goalSize +
            " 球桌1200x700 球x,y,vx,vy=" +
            [x, y, vx, vy].map(Math.round) +
            " 我方球拍" +
            xy(state.paddles[id]),
        ),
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
        ctx.arc(x, 350, state.goalSize / 2, 0, 2 * Math.PI);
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
