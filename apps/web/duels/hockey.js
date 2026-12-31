import { simulateRink } from "upstream/physics.ts";
import { colors, ctx, disc, floor, ids, mount, stroke, winner } from "./runtime";
import { clamp, flare, ring, label } from "./arena-fx";

const options = Array.from({ length: 12 }, (_, i) => i);
const sideX = (x, i) => (i ? 1200 - x : x);
const goal = 5;

// Predict a rail rebound at the paddle's chosen depth. The upstream physics
// still decides collisions, impulses, goal-mouth contacts and actual goals.
function rebound(y) {
  const t = (((y - 22) % 1312) + 1312) % 1312;
  return 22 + Math.min(t, 1312 - t);
}

function control(s, i, plan) {
  const p = s.paddles[ids[i]],
    rival = s.paddles[ids[1 - i]];
  const x = sideX(s.puckX, i),
    y = s.puckY,
    vx = i ? -s.puckVx : s.puckVx,
    vy = s.puckVy;
  const px = sideX(p.x, i);
  const mode = plan % 4,
    lane = Math.floor(plan / 4);
  const depth = [86, 265, 153, 330][mode];
  let tx = depth,
    ty = 350;
  if (x < px - 32) {
    // Return around a puck that slipped past, without driving it into our own net.
    tx = 50;
    ty = x < 120 ? y : clamp(y + (p.y > y ? 90 : -90), 52, 648);
  } else if (vx < -45 || (x < 610 && vx < 130)) {
    const horizon = [0.11, 0.34, 0.19, 0.25][mode];
    const rush = x < 570 && (Math.abs(vx) < 95 || (x - depth) / -vx < horizon);
    if (rush) tx = clamp(Math.max(px + 50, x - 55), 52, 558);
    else if (mode === 2) tx = clamp(135 + (x - 500) * 0.14, 110, 226);
    const intercept = clamp((x - tx - 54) / Math.max(-vx, 1), 0, 1.45);
    const predicted = rebound(y + vy * intercept);
    const open = rival.y > 350 ? -1 : 1;
    const target = lane === 0 ? 350 + open * (s.goalSize / 2 - 50) : lane === 1 ? -306 : 1006;
    // Choose the contact normal from incoming velocity and desired exit vector.
    const bearing = Math.atan2(target - predicted, Math.max(560, 1200 - x));
    const normal = Math.atan2(1050 * Math.sin(bearing) - vy, 1050 * Math.cos(bearing) - vx);
    const offset = clamp(64 * Math.sin(normal), -41, 41);
    ty = clamp(predicted - offset, 43, 657);
    if (intercept > 0.5 && mode === 0) ty = clamp(ty, 220, 480);
    if (x > 650 && mode === 3) tx = 412;
  } else {
    // Recover into the chosen formation while the opponent controls the puck.
    if (mode === 3) tx = 428;
    const cover = mode === 1 || mode === 3 ? y : (y + rival.y) / 2;
    ty = 350 + clamp((cover - 350) * [0.32, 0.65, 0.48, 0.78][mode], -218, 218);
  }
  const dx = sideX(tx, i) - p.x,
    dy = ty - p.y;
  const scale = Math.max(58, Math.hypot(dx, dy)) / 0.91;
  p.inputX = dx / scale;
  p.inputY = dy / scale;
}

mount(() => {
  const scores = [0, 0],
    hits = [0, 0],
    saves = [0, 0],
    contact = [0, 0],
    trail = [];
  let serveCount = 0,
    dead = 0,
    first = 0,
    pause = 0,
    rally = 0,
    still = 0,
    anchor = [600, 350],
    scorer = -1;
  let state;
  function serve() {
    const dir = (serveCount + first) % 2 ? 1 : -1;
    const index = serveCount + dead * 7;
    const speed = 780 + ((index * 113) % 300);
    const angle = [0.26, -0.34, -0.16, 0.31, 0.11, -0.23, 0.28, -0.13][index % 8];
    state = {
      arenaWidth: 1200,
      arenaHeight: 700,
      paddleRadius: dead ? 25 : 42,
      puckRadius: 22,
      goalSize: dead ? 518 : 300,
      leftPlayerId: ids[0],
      puckX: 600,
      puckY: 350,
      puckVx: dir * speed,
      puckVy: angle * speed,
      paddles: Object.fromEntries(
        ids.map((id, i) => [id, { playerId: id, x: sideX(218, i), y: 350, vx: 0, vy: 0 }]),
      ),
    };
    trail.length = 0;
    rally = still = 0;
    anchor = [600, 350];
    contact.fill(0);
  }
  serve();
  return {
    frames: 12,
    planCount: 12,
    start(opener) {
      first = opener;
      serve();
      pause = 36;
    },
    steer: (_, plan) => plan,
    get finished() {
      return scores.includes(goal);
    },
    advance(plans) {
      if (pause) {
        pause--;
        // Hold the scoring frame briefly before placing the puck at centre.
        if (pause === 36 && scorer >= 0) serve();
        if (!pause) scorer = -1;
        return;
      }
      const { puckX: x, puckY: y, puckVx: vx } = state;
      // Commit to each stroke for about 0.2 s. A perfect servo that
      // replans every physics frame can block every shot indefinitely.
      if (rally % 13 === 0) ids.forEach((_, i) => control(state, i, plans[i]));
      trail.push([x, y]);
      if (trail.length > 14) trail.shift();
      const before = { ...state, paddles: {} };
      Object.assign(state, simulateRink(state, 1 / 60));
      // Keep tiny floating-point differences from accumulating over long rallies.
      const snap = (v) => Math.round(v * 1e5) / 1e5;
      for (const k of ["puckX", "puckY", "puckVx", "puckVy"]) state[k] = snap(state[k]);
      for (const p of Object.values(state.paddles)) for (const k of ["x", "y", "vx", "vy"]) p[k] = snap(p[k]);
      ids.forEach((id, i) => {
        const p = state.paddles[id];
        if (contact[i] > 0) contact[i]--;
        // Compare with the same physics step without paddles. A rebound off
        // a post or rail alone must never award a hit or a save.
        if (contact[i] || Math.hypot(p.x - x, p.y - y) > state.paddleRadius + 60) return;
        const free = simulateRink(before, 1 / 60);
        if (Math.hypot(free.puckVx - state.puckVx, free.puckVy - state.puckVy) < 1) return;
        hits[i]++;
        contact[i] = 12;
        if ((i ? vx : -vx) <= 0 || (i ? -1 : 1) * state.puckVx <= 0) return;
        // Only count a save if an unblocked shot would cross our goal line.
        let forecast = free;
        for (let step = 0; step < 4 && !forecast.goal; step++) {
          forecast = simulateRink({ ...before, ...forecast }, 0.25);
        }
        if (forecast.goal === (i ? "right" : "left")) saves[i]++;
      });
      if (state.goal) {
        scorer = Number(state.goal === "left");
        scores[scorer]++;
        if (this.finished) return;
        dead = 0;
        serveCount++;
        pause = 62;
        return;
      }
      if (Math.hypot(state.puckX - anchor[0], state.puckY - anchor[1]) > 46) {
        anchor = [state.puckX, state.puckY];
        still = 0;
      }
      const pressure = dead ? 1 : clamp((rally - 72) / 300, 0, 1);
      state.goalSize = 300 + pressure * 218;
      state.paddleRadius = 42 - pressure * 17;
      if ((x - 600) * (state.puckX - 600) < 0 && Math.abs(state.puckVx) > 160) {
        const boost = clamp((1080 + pressure * 355) / Math.hypot(state.puckVx, state.puckVy), 1, 2.4);
        state.puckVx *= boost;
        state.puckVy *= boost;
      }
      if (++still >= 90 || ++rally >= 840) {
        dead++;
        serveCount++;
        serve();
        pause = 36;
      }
    },
    snapshot() {
      const { puckX: x, puckY: y, puckVx: vx, puckVy: vy } = state;
      return {
        hints: ids.map((id, i) => {
          const incoming = (i ? vx : -vx) > 0;
          const arrival = rebound(y + (vy * sideX(x, i)) / Math.max(Math.abs(vx), 1));
          const lane = (y) => (y < 290 ? "上" : y > 410 ? "下" : "中");
          return (
            (pause || (!serveCount && !rally)
              ? "发球"
              : incoming
                ? "来球" + lane(arrival)
                : "攻向" + lane(y)) +
            (state.goalSize > 390 ? " 快球" : "") +
            " 敌拍" +
            lane(state.paddles[ids[1 - i]].y) +
            " 我挡" +
            saves[i] +
            " 敌挡" +
            saves[1 - i]
          );
        }),
        options: [options, options],
        scores,
        winner: winner(scores),
        finished: this.finished,
        stats: hits.map((n, i) => "击球 " + n + " · 扑救 " + saves[i]),
        situation:
          scorer >= 0
            ? (scorer ? "粉方" : "蓝方") + "进球！"
            : pause || !rally
              ? dead
                ? "僵局重发"
                : "中场发球"
              : "球速 " + Math.round(Math.hypot(vx, vy)) + " px/s · " + (vx > 0 ? "攻向粉方" : "攻向蓝方"),
      };
    },
    draw() {
      drawRink(state, trail, contact, scores, scorer, pause, dead);
    },
  };
});

function drawRink(s, trail, contact, scores, scorer, pause, dead) {
  floor(60);
  const top = (700 - s.goalSize) / 2;
  ctx.save();
  ctx.setLineDash([9, 14]);
  ctx.strokeStyle = "#92bffd66";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(600, 20);
  ctx.lineTo(600, 680);
  ctx.stroke();
  ctx.restore();
  ring(600, 350, 116, "#83b5e150", 4);
  ring(600, 350, 98, "#83b5e12a");
  const bg = ctx.createLinearGradient(0, 0, 1200, 0);
  bg.addColorStop(0, "#2bd5ff1f");
  bg.addColorStop(0.5, "#accdff04");
  bg.addColorStop(1, "#ff51911f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 700);
  ids.forEach((id, i) => {
    const c = colors[i],
      x = sideX(7, i),
      r = s.paddleRadius;
    ctx.save();
    ring(x, 350, s.goalSize / 2 + 32, c + "58", 3);
    ring(x, 350, s.goalSize / 2 + 12, c + "32", 2);
    ctx.fillStyle = c + "40";
    ctx.fillRect(i ? 1179 : 0, top, 21, s.goalSize);
    for (let y = top + 12; y < 700 - top - 6; y += 17) {
      ctx.fillStyle = c + "85";
      ctx.fillRect(i ? 1182 : 0, y, 18, 2);
    }
    for (let j = 0; j < goal; j++) {
      const px = sideX(422 + j * 27, i);
      ring(px, 42, 8, c + "8c", 2);
      if (j < scores[i]) disc(px, 42, 6, c);
    }
    for (const v of [-1, 1]) {
      const y = 350 + (v * s.goalSize) / 2;
      stroke(c, 8, [600, 350 + v * 342], [x, 350 + v * 342], [x, y]);
      disc(x, y, 8, "#f4faff");
      ring(sideX(330, i), 350 + v * 191, 39, c + "3a", 3);
      disc(sideX(330, i), 350 + v * 191, 5, c + "77");
    }
    const p = s.paddles[id];
    if (contact[i]) ring(p.x, p.y, r + 2 * (12 - contact[i]), c + "a6", 3);
    disc(p.x, p.y + 5, r + 3, "#010819");
    disc(p.x, p.y, r, c);
    disc(p.x, p.y, r * 0.84, "#0b162e");
    ring(p.x, p.y, r * 0.63, c, 2);
    disc(p.x, p.y, r * 0.48, c);
    ctx.restore();
  });
  label("先得 " + goal + " 分", 600, 42, "#c8dff4", 17);
  if (s.goalSize > 390) label("加速回合", 600, 659, "#ffd17a", 17);
  trail.forEach(([x, y], i) => {
    ctx.fillStyle =
      "#ffca5a" +
      Math.round(8 + i * 6)
        .toString(16)
        .padStart(2, "0");
    ctx.beginPath();
    ctx.arc(x, y, 4 + i, 0, Math.PI * 2);
    ctx.fill();
  });
  disc(s.puckX, s.puckY, 22, "#ffb339");
  disc(s.puckX, s.puckY, 16, "#fff8ce");
  ring(s.puckX, s.puckY, 11, "#ffce5e", 3);
  if (scorer >= 0 || pause) {
    const color = scorer < 0 ? "#ffdf83" : colors[scorer];
    const text =
      scorer < 0
        ? dead
          ? "重新发球"
          : "中场发球"
        : (scorer ? "粉方" : "蓝方") + (scores[scorer] === goal ? "获胜" : "进球 +1");
    flare(600, 350, 140, color);
    ctx.fillStyle = "#071127ee";
    ctx.fillRect(466, 313, 268, 74);
    stroke(color, 3, [466, 388], [734, 388]);
    label(text, 600, 350, color, 34);
  }
}
