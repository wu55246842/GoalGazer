import { ctx as g, mount, colors } from "./runtime";
import { ring, flare } from "./arena-fx";
import { rect, text, poly, line, stage, ink, meter, oval, burst } from "./battle-art";
import { createCorsair, port } from "./corsair-sim.mjs";

const gold = "#ffdb72",
  wood = "#542b26",
  canvas = "#fff1c6",
  foam = "#99ffef";
function harbour(i, f) {
  const x = port(i),
    c = colors[i];
  g.save();
  g.translate(x, 350);
  if (i) g.scale(-1, 1);
  oval(-70, 8, 92, 105, "#24d6de40");
  for (let k = 0; k < 5; k++) {
    const a = k * 1.25 + f * 0.012;
    ring(0, 0, 66 + Math.sin(f * 0.06) * 3, c, 4, a, a + 0.85);
  }
  for (const d of [-1, 1]) {
    const y = d * 69;
    rect(-128, y - 21, 166, 44, ink);
    for (let i = 0; i < 15; i++) {
      const x = -126 + i * 11;
      rect(x, y - 19, 10, 37, i % 2 ? "#8a4932" : "#a9643e");
      rect(x, y - 19, 10, 3, "#f2b372");
    }
    for (const x of [-100, -42, 24]) {
      for (const dy of [-16, 16]) {
        oval(x, y + dy, 7, 7, wood);
        oval(x, y + dy - 2, 5, 5, gold);
      }
    }
  }
  rect(-137, -57, 80, 114, wood);
  poly(ink, -129, -67, -64, -67, -41, 0, -64, 67, -129, 67);
  poly(i ? "#ac3754" : "#176988", -129, -62, -67, -62, -48, 0, -67, 62, -129, 62);
  for (let j = 0; j < 5; j++) line(c, 3, -109 + j * 10, -57, -92 + j * 10, 0, -109 + j * 10, 57);
  g.restore();
}
function chest(x, y, f, scale = 1) {
  g.save();
  g.translate(x, y + Math.sin(f * 0.08) * 3);
  g.scale(scale, scale);
  flare(0, 0, 69, gold);
  ring(0, 0, 36 + Math.sin(f * 0.08) * 3, gold, 2);
  for (let j = 0; j < 6; j++) {
    const a = j * 1.047 + f * 0.025;
    oval(41 * Math.cos(a), 41 * Math.sin(a), 2, 2, "#fffaca");
  }
  rect(-26, -16, 52, 36, wood);
  rect(-23, -13, 46, 30, gold);
  rect(-20, -10, 40, 24, "#a84f24");
  rect(-20, -10, 40, 7, "#ed8530");
  rect(-21, -1, 42, 4, wood);
  for (const dx of [-16, 11]) rect(dx, -13, 5, 30, gold);
  rect(-6, -4, 12, 12, "#fff187");
  rect(-2, 0, 4, 6, wood);
  g.restore();
}
function ship(p, f) {
  if (!p.hp) return;
  const c = colors[p.i],
    dark = p.i ? "#982642" : "#055481";
  g.save();
  const angle = p.vx || p.vy ? Math.atan2(p.vy, p.vx) : p.i ? Math.PI : 0;
  for (let i = 1; i < p.wake.length; i++) {
    const a = p.wake[i - 1],
      b = p.wake[i],
      t = i / p.wake.length;
    g.globalAlpha = t * 0.32;
    line(foam, 47 - 28 * t, a.x, a.y, b.x, b.y);
    for (const k of [-1, 1]) {
      const d = k * (35 - 17 * t + Math.sin(i * 7 + f * 0.12) * 3);
      oval(b.x - d * Math.sin(angle), b.y + d * Math.cos(angle), 4, 3, "#c5ffff");
    }
  }
  g.globalAlpha = 1;
  g.translate(p.x, p.y);
  if (p.shield) {
    oval(0, 0, 59, 59, c + "25");
    ring(0, 0, 56 + Math.sin(f * 0.23) * 3, c, 3);
  }
  g.rotate(angle);
  oval(-4, 6, 57, 26, "#02122695");
  line(wood, 7, 18, 0, 63, 0);
  line(gold, 3, 18, -1, 62, -1);
  poly("#210f1b", -49, -21, -14, -24, 30, -20, 55, 0, 30, 20, -14, 24, -49, 21, -54, 0);
  poly("#995732", -46, -18, -14, -20, 28, -16, 48, 0, 28, 16, -14, 20, -46, 18, -50, 0);
  for (let j = -2; j <= 2; j++) line("#6b351e", 2, -45, 6 * j, 31, 6 * j);
  for (const k of [-1, 1]) {
    line(gold, 3, -46, 18 * k, -14, 21 * k, 27, 17 * k, 49, 0);
    for (const dx of [-29, -8, 14]) {
      rect(dx, k * 21 - 6, 8, 12, ink);
      rect(dx, k * 26 - 1, 8, 3, "#adb7b4");
    }
  }
  for (const [x, size] of [
    [23, 0.74],
    [-8, 1],
    [-35, 0.54],
  ]) {
    g.save();
    g.translate(x, 0);
    g.scale(size, size);
    const billow = 26 + Math.sin(f * 0.15 + x) * 3;
    line(ink, 4, -3, -34, -3, 34);
    line(gold, 2, -3, -34, -3, 34);
    poly(wood, -2, -32, 18, -29, billow + 3, 0, 18, 29, -2, 32, 3, 0);
    poly(canvas, 0, -30, 17, -26, billow, 0, 17, 26, 0, 30, 6, 0);
    poly(c, 1, -23, 17, -20, billow - 1, 0, 17, 20, 1, 23, 6, 0);
    poly(dark, 1, -23, 10, -22, 15, 0, 10, 22, 1, 23, 6, 0);
    poly("white", 10, 0, 15, -9, 21, 0, 15, 9);
    g.restore();
  }
  line(gold, 3, -42, 0, -64, 0);
  poly(c, -46, 0, -71, -11, -67, 0, -72, 9);
  if (p.flash) flare(0, 0, 53, "#ff8234");
  g.restore();
  meter(p.x - 35, p.y - 62, 70, 6, p.hp / 100, c);
  if (p.surge) text("顺流", p.x, p.y + 64, 16, foam);
  else if (p.slow) text("断帆", p.x, p.y + 65, 16, gold);
}
function draw(s) {
  const f = s.frame,
    t = s.treasure;
  g.drawImage(stage, 0, 0, 1200, 700);
  for (let j = 0; j < 89; j++) {
    const x = (((j * 199 + j * j * 7 + f * 0.53 * s.wind) % 1200) + 1200) % 1200,
      y = 115 + ((j * 79 + j * j * 43) % 464);
    const k = 5 + Math.sin(j + f * 0.065) * 4;
    line("#c6ffff57", 1.5, x - k, y, x, y + 1, x + k, y);
  }
  for (const p of s.ships) harbour(p.i, f);
  for (const [i, lane] of s.lanes.entries()) {
    g.save();
    g.translate(lane.x, lane.y);
    const ready = !lane.cooldown;
    g.globalAlpha = ready ? 0.84 : 0.24;
    for (let j = 0; j < 3; j++) {
      const r = 14 + j * 10;
      const angle = f * 0.032 + 2 * j;
      ring(0, 0, r, foam, 2, angle, angle + Math.PI * 1.66);
    }
    if (ready) {
      flare(0, 0, 43, "#20cab6");
      for (let j = -1; j <= 1; j++) {
        const y = j * 9;
        line(foam, 3, -9, y + 2, 0, y - 3, 9, y + 2);
      }
    }
    g.restore();
  }
  if (t.owner >= 0) {
    const x = port(t.owner);
    g.setLineDash([9, 12]);
    g.lineDashOffset = -f * 0.6;
    line("#ffe384a6", 3, t.x, t.y, x, 350);
    g.setLineDash([]);
    g.lineDashOffset = 0;
  }
  for (const p of s.ships) ship(p, f);
  if (t.owner < 0) chest(t.x, t.y, f);
  else chest(t.x, t.y - 33, f, 0.59);
  for (const b of s.shots) {
    const r = 1 - b.life / b.total;
    const x = b.x + (b.tx - b.x) * r,
      y = b.y + (b.ty - b.y) * r;
    const z = 112 * r * (1 - r);
    oval(x, y, 7, 4, "#01112095");
    const c = b.kind === 1 ? "#ff7832" : b.kind === 0 ? "#a4f5ff" : gold;
    flare(x, y - z, 24, c);
    oval(x, y - z, 9, 9, ink);
    oval(x, y - z, 6, 6, c);
  }
  for (const b of s.bursts) {
    const t = b.life / 32,
      c = b.label ? "#ffad31" : foam;
    flare(b.x, b.y, b.size * t, c);
    burst(b.x, b.y, b.size, t, c);
    ring(b.x, b.y, b.size * (1 - t), c + "7a", 2);
    if (b.label) {
      text(b.label, b.x, b.y - 97 + t * 31, 24, ink);
      text(b.label, b.x, b.y - 100 + t * 31, 24, canvas);
    }
  }
  for (const p of s.ships) {
    const x = p.i ? 794 : 24,
      c = colors[p.i];
    poly("#041729e8", x, 18, x + 382, 18, x + 364, 94, x + 19, 94);
    line(c, 3, x, 18, x + 382, 18);
    text(p.i ? "玫瑰号" : "潮汐号", x + 74, 45, 21, c);
    text(p.hp ? "船体 " + p.hp : "修复中", x + 174, 45, 17, canvas);
    meter(x + 37, 65, 178, 8, p.hp / 100, c);
    for (let k = 0; k < 3; k++) {
      const dx = x + 253 + 40 * k;
      poly("#1d3948", dx - 16, 55, dx, 36, dx + 16, 55, dx, 74);
      poly(k < s.scores[p.i] ? gold : "#577184", dx - 11, 55, dx, 41, dx + 11, 55, dx, 69);
    }
  }
  poly("#041729e8", 429, 18, 771, 18, 745, 73, 455, 73);
  text(
    s.finished ? (s.scores[0] === 3 ? "蓝方" : "粉方") + "制霸海峡" : s.message || s.snapshot().situation,
    600,
    46,
    24,
    gold,
  );
  rect(477, 623, 246, 48, "#041729db");
  text(!f ? "先运回 3 箱" : s.wind > 0 ? "东向风   → → →" : "← ← ←   西向风", 600, 648, 20, canvas);
}
mount(() => {
  const s = createCorsair();
  s.draw = () => draw(s);
  return s;
});
