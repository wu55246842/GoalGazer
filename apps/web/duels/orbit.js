import Game from "upstream/game.js";
import { mount, ids, colors, ctx, disc, floor, winner, stroke } from "./runtime";
import { clamp, flare, label, ring } from "./arena-fx";

const shots = [
  // Reload in frames, projectile speed, lead fraction.
  [51, 670, 0.78],
  [40, 625, 0.65],
  [58, 1110, 1],
];
const angle = (x, y) => Math.atan2(x, -y);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

mount((round, opener = 0) => {
  const game = new Game();
  const ships = ids.map((id, i) => {
    game.addPlayer({ id, emit() {} }, id);
    return Object.assign(game.players[id], {
      x: 1500 + (i ? 390 : -390),
      y: 1500 + (i ? 86 : -86),
      direction: i ? -Math.PI / 2 : Math.PI / 2,
      speed: 0,
      hp: 200,
      dodgeUntil: -60,
      dodge: [0, 0],
      vx: 0,
      vy: 0,
      gun: i ? -Math.PI / 2 : Math.PI / 2,
      fireCooldown: 0.55,
      fired: 0,
      hits: 0,
      flash: 0,
      recoil: 0,
      trail: [],
    });
  });
  let frame = 0,
    width = 536,
    height = 276;

  // Predict closest approach against current velocity. Ignore receding fire.
  function threat(p) {
    let best = null;
    for (const b of game.bullets) {
      if (b.parentID === p.id) continue;
      const x = b.x - p.x,
        y = b.y - p.y;
      const dx = Math.sin(b.direction) * b.speed - p.vx,
        dy = -Math.cos(b.direction) * b.speed - p.vy;
      const t = -(x * dx + y * dy) / (dx * dx + dy * dy);
      if (t <= 0 || t > 0.7 || (best && best.t < t)) continue;
      const cross = (x * dy - y * dx) / Math.hypot(dx, dy);
      if (Math.abs(cross) < 68) best = { t, x: -dy * Math.sign(cross || 1), y: dx * Math.sign(cross || 1) };
    }
    return best;
  }

  function helm(p, q, i, plan) {
    const dx = q.x - p.x,
      dy = q.y - p.y,
      d = Math.max(1, Math.hypot(dx, dy));
    const mode = plan % 4;
    const closing = clamp((d - [330, 145, 380, 610][mode]) / 145, -1, 1);
    const weave = Math.sin((frame + 17) / [110, 48, 31, 78][mode]);
    const sign = opener === i ? 1 : -1;
    const lateral = [0.97 * sign, 0.48 * weave, 1.28 * weave * sign, 0.68 * sign][mode];
    let vx = (dx * closing - dy * lateral) / d,
      vy = (dy * closing + dx * lateral) / d;
    const incoming = mode === 2 && threat(p);
    if (incoming && frame >= p.dodgeUntil + 87) {
      const speed = Math.hypot(incoming.x, incoming.y);
      p.dodgeUntil = frame + 12;
      p.fireCooldown += 0.32;
      p.dodge = [incoming.x / speed, incoming.y / speed];
    }
    if (mode === 2 && frame < p.dodgeUntil) [vx, vy] = p.dodge;
    // Keep the hull inside the visible play area. Both ships see the same perimeter.
    const wall = (offset, edge) => Math.sign(offset) * Math.max(0, 1 - (edge - Math.abs(offset)) / 85);
    vx -= 1.75 * wall(p.x - 1500, width);
    vy -= 1.75 * wall(p.y - 1500, height);
    const scale = [208, 220, 198, 198][mode] / Math.max(1, Math.hypot(vx, vy));
    const accel = mode === 2 ? 0.105 : 0.075;
    return [p.vx + (vx * scale - p.vx) * accel, p.vy + (vy * scale - p.vy) * accel];
  }

  function aim(p, q, type) {
    const [, speed, lead] = shots[type];
    const x = q.x - p.x,
      y = q.y - p.y;
    // Positive intercept time for a constant-velocity target.
    const a = speed ** 2 - q.vx ** 2 - q.vy ** 2,
      b = x * q.vx + y * q.vy;
    const t = (b + Math.sqrt(b * b + a * (x * x + y * y))) / a;
    const spread = type === 1 ? [0, -0.067, 0.067][p.fired % 3] : 0;
    return angle(x + q.vx * t * lead, y + q.vy * t * lead) + spread;
  }

  return {
    frames: 15,
    planCount: 12,
    start(first) {
      opener = first;
    },
    steer: (_, plan) => plan,
    get finished() {
      return ships.some((p) => p.hp <= 0);
    },
    advance(plans) {
      frame++;
      // Narrow the firing lanes gradually, never score damage from the clock.
      const pressure = clamp((frame - 900) / 1800, 0, 1);
      width = 536 - pressure * 372;
      height = 276 - pressure * 182;
      const velocities = ships.map((p, i) => helm(p, ships[1 - i], i, plans[i]));
      const hp = ships.map((p) => p.hp);
      ships.forEach((p, i) => {
        const gun = Math.floor(plans[i] / 4);
        p.gun = aim(p, ships[1 - i], gun);
        p.flash = Math.max(0, p.flash - 1);
        p.recoil = Math.max(0, p.recoil - 1);
        if (frame === 1 && round > 1 && i !== (round + opener) % 2) p.fireCooldown += 0.28;
      });
      // The original server integrates velocity and handles all hits. A separate
      // turret can fire while strafing; set its bearing at the instant of firing.
      ships.forEach((p, i) => {
        [p.vx, p.vy] = velocities[i];
        p.speed = Math.hypot(p.vx, p.vy);
        game.handleInput(p, angle(p.vx, p.vy));
      });
      game.update();
      for (const bullet of game.bullets) {
        if (bullet.launched) continue;
        const i = ids.indexOf(bullet.parentID),
          p = ships[i];
        const [delay, speed] = shots[Math.floor(plans[i] / 4)];
        bullet.launched = true;
        bullet.direction = p.gun;
        bullet.speed = speed;
        p.fireCooldown = (delay - (plans[i] % 4 === 1 ? 5 : 0)) / 60;
        p.fired++;
        p.recoil = 10;
      }
      game.bullets = game.bullets.filter((b) => Math.abs(b.x - 1500) < 600 && Math.abs(b.y - 1500) < 350);
      const d = distance(...ships);
      const gap = Math.max(0, 66 - d) / 2;
      const dx = (ships[1].x - ships[0].x) / (d || 1),
        dy = (ships[1].y - ships[0].y) / (d || 1);
      ships.forEach((p, i) => {
        p.x = clamp(p.x + (i ? 1 : -1) * dx * gap, 1500 - width, 1500 + width);
        p.y = clamp(p.y + (i ? 1 : -1) * dy * gap, 1500 - height, 1500 + height);
        if (frame % 2 === 0) {
          p.trail.push([p.x, p.y]);
          if (p.trail.length > 14) p.trail.shift();
        }
        if (hp[i] > p.hp) {
          p.flash = 16;
          ships[1 - i].hits += (hp[i] - p.hp) / 10;
        }
      });
    },
    snapshot() {
      const scores = ships.map((p) => Math.max(0, p.hp));
      const range = Math.round(distance(...ships));
      return {
        scores,
        finished: this.finished,
        winner: scores.every((s) => !s) ? -1 : winner(scores),
        options: [shotsByPlan, shotsByPlan],
        hints: ships.map((p, i) => {
          const q = ships[1 - i];
          const cross = ((q.x - p.x) * q.vy - (q.y - p.y) * q.vx) / (range || 1);
          return (
            "距" +
            range +
            " 敌横速" +
            Math.round(Math.abs(cross)) +
            " 我中" +
            p.hits +
            "/" +
            p.fired +
            (threat(p) ? " 来弹" : "") +
            (width < 520 ? " 缩圈" : "")
          );
        }),
        stats: ships.map((p) => "命中 " + p.hits + " / " + p.fired + " 发"),
        situation: "舰距 " + range + " m · " + (width < 535 ? "战区收缩" : "自由交火"),
      };
    },
    draw() {
      drawBattle(ships, game.bullets, frame, width, height);
    },
  };
});
const shotsByPlan = Array.from({ length: 12 }, (_, i) => i);

// Fixed spectator camera: trajectories and the shrinking perimeter stay legible.
function drawBattle(ships, bullets, frame, width, height) {
  floor(60);
  for (let i = 1; i <= 185; i++) {
    const x = (i * 739 + i * i * 157) % 1200,
      y = (i * 383 + i * i * 13) % 700;
    ctx.fillStyle = i % 7 ? "#a5d7ff52" : "#cce7ffb5";
    ctx.fillRect(x, y, i % 7 ? 1.6 : 2.7, 1.6);
  }
  ctx.save();
  ctx.translate(-900, -1150);
  ring(1500, 1500, 74, "#87cfff24", 3);
  ring(1500, 1500, 91, "#87cfff18");
  const w = width + 32,
    h = height + 32,
    shrinking = width < 535;
  ctx.save();
  ctx.beginPath();
  ctx.rect(900, 1150, 1200, 700);
  ctx.rect(1500 - w, 1500 - h, w * 2, h * 2);
  ctx.fillStyle = shrinking ? "#380f2555" : "#030a1d66";
  ctx.fill("evenodd");
  ctx.setLineDash([14, 9]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = shrinking ? "#ff9966c0" : "#7fbdff65";
  ctx.strokeRect(1500 - w, 1500 - h, w * 2, h * 2);
  ctx.restore();
  for (const dx of [-1, 1])
    for (const dy of [-1, 1]) {
      const x = 1500 + w * dx,
        y = 1500 + h * dy;
      stroke(shrinking ? "#ffb871" : "#85c3ff", 3, [x - dx * 28, y], [x, y], [x, y - dy * 28]);
    }
  label(shrinking ? "战区收缩" : "星舰交火", 1500, 1174, shrinking ? "#ffbd79" : "#89b3de", 17);
  for (const b of bullets) {
    const color = colors[ids.indexOf(b.parentID)];
    stroke(color, 4, [b.x - Math.sin(b.direction) * 18, b.y + Math.cos(b.direction) * 18], [b.x, b.y]);
    disc(b.x, b.y, 4, "#fff");
  }
  ships.forEach((p, i) => {
    const { x, y } = p,
      c = colors[i];
    if (p.hp <= 0) {
      flare(x, y, 110, "#ff923d");
      ring(x, y, 57, "#ffe099", 4);
      label("击毁", x, y, "white", 22);
      return;
    }
    ctx.save();
    ctx.lineJoin = "round";
    if (p.trail.length > 1) stroke(c + "50", 6, ...p.trail);
    ctx.translate(x, y);
    if (p.dodgeUntil > frame) ring(0, 0, 33, c, 2);
    ctx.rotate(p.direction);
    const flame = 9 + Math.hypot(p.vx, p.vy) * 0.04 + 3 * Math.sin(frame * 0.42);
    for (const s of [-1, 1]) {
      stroke(c, 4, [s * 10, 13], [s * 10, 13 + flame]);
      ctx.fillStyle = i ? "#732750" : "#09557b";
      stroke(c, 2.5, [0, -27], [s * 23, 20], [s * 8, 15], [0, 8], [0, -27]);
      ctx.fill();
      stroke(c, 2, [s * 13, 1], [s * 17, 12], [s * 7, 8]);
      stroke("#e2f8ff", 1.6, [s * 6, -8], [s * 11, 10]);
    }
    ctx.rotate(p.gun - p.direction);
    stroke("#0d172e", 10, [0, 0], [0, -28]);
    stroke(c, 5, [0, 0], [0, -28 + p.recoil * 0.4]);
    if (p.recoil > 0) flare(0, -30, 2 * p.recoil, c);
    disc(0, 0, 9, c);
    disc(0, 0, 4, "white");
    ctx.restore();
    if (p.flash) {
      const k = (16 - p.flash) / 16;
      ring(x, y, 27 + 22 * k, "#fff2b0", 2);
      flare(x, y, 48 * (1 - k), "#ffae5c");
      label("−10", x + 36, y - 32 * k, "#ffe7a0");
    }
    const other = ships[1 - i];
    const offset =
      y < 1225 || (Math.abs(other.x - x) < 80 && other.y < y && y - other.y < 100 && y < 1780) ? 49 : -48;
    stroke("#040d20", 9, [x - 38, y + offset], [x + 38, y + offset]);
    stroke(c, 6, [x - 38, y + offset], [x - 38 + (76 * p.hp) / 200, y + offset]);
  });
  ctx.restore();
}
