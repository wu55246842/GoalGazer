import { ctx as g, mount, colors } from "./runtime";
import { clamp, flare, ring } from "./arena-fx";
import { rect, text, poly, line, stage, ink, meter, oval } from "./battle-art";
import { point, pads, length, createApex } from "./apex-sim.mjs";

const gold = "#ffe063";
function at(s, off = 0) {
  const p = point(s);
  return { x: p.x - Math.sin(p.angle) * off, y: p.y + Math.cos(p.angle) * off, a: p.angle };
}
// Rasterize the fixed track once at the closest broadcast zoom.
function circuit() {
  const surface = document.createElement("canvas");
  surface.width = 2400;
  surface.height = 1400;
  const c = surface.getContext("2d");
  c.scale(2, 2);
  c.lineJoin = "round";
  const track = new Path2D();
  for (let i = 0; i < length; i += 6) {
    const { x, y } = point(i);
    track.lineTo(x, y);
  }
  track.closePath();
  function stripe(w, color, dash = []) {
    c.setLineDash(dash);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke(track);
  }
  c.save();
  c.translate(0, 14);
  stripe(146, "#03071790");
  c.restore();
  stripe(147, "#0a1428");
  stripe(141, "#8ea9ce");
  stripe(137, "#223456");
  stripe(132, "#76ecff", [23, 60]);
  stripe(124, "#09152b");
  stripe(119, "#d6ddfa");
  stripe(120, "#fe535b", [14, 14]);
  stripe(109, "#394660");
  stripe(103, "#232c42");
  stripe(82, "#20273d");
  stripe(53, "#242d43");
  stripe(2, "#d8efff73", [18, 15]);
  for (let i = 0; i < length; i += 43) {
    const { x, y, a } = at(i);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = "#0e163965";
    c.fillRect(0, -54, 1, 108);
    if (i % 129 === 0) {
      c.fillStyle = "#ffd36a";
      for (const k of [-1, 1])
        for (let j = 0; j < 3; j++) {
          c.save();
          c.translate(j * 7, 64 * k);
          c.rotate(0.65);
          c.fillRect(-1, -4, 3, 8);
          c.restore();
        }
    }
    c.restore();
  }
  for (let i = -6; i < 6; i++)
    for (let j = -1; j <= 0; j++) {
      c.fillStyle = (i + j) % 2 ? "#ffffff" : "#060f25";
      c.fillRect(600 + 9 * j, 590 + 9 * i, 9, 9);
    }
  return surface;
}
function drawPad(p, f) {
  const { x, y, a } = at(p.s, p.offset);
  g.save();
  g.translate(x, y);
  g.rotate(a);
  rect(-24, -13, 48, 26, "#000718d0");
  for (let j = -1; j <= 1; j++) {
    const d = j * 14;
    poly(
      (Math.floor(f / 6) + j) % 3 === 0 ? "white" : gold,
      d - 8,
      -11,
      d,
      -11,
      d + 9,
      0,
      d,
      11,
      d - 8,
      11,
      d + 1,
      0,
    );
  }
  g.restore();
}
function car(p, f) {
  const c = colors[p.i],
    bright = p.i ? "#ffe3ef" : "#e4ffff",
    body = p.i ? "#b51958" : "#067cb0";
  const { x, y, a } = at(p.s, p.offset);
  const fast = p.boost || p.pad;
  g.save();
  for (const [i, m] of p.marks.entries()) {
    const t = i / p.marks.length;
    if (!m.boost && !m.drift) continue;
    for (const sign of [-1, 1]) {
      const src = at(m.s, m.offset + sign * 10),
        end = p.marks[i + 1] || p,
        next = at(end.s, end.offset + sign * 10);
      g.globalAlpha = t * 0.78;
      line(m.boost ? c : "#b8c3d6", m.boost ? 5 : 3, src.x, src.y, next.x, next.y);
    }
  }
  g.globalAlpha = 1;
  g.translate(x, y);
  g.rotate(a + p.heading);
  oval(0, 3, 31, 17, "#05061bb0");
  if (fast) {
    flare(-29, 0, 30, c);
    for (const k of [-7, 7]) {
      poly(c, -20, k - 4, -45 - Math.sin(f * 0.5) * 4, k, -19, k + 4);
      poly("#fff", -20, k - 2, -36, k, -19, k + 2);
    }
  }
  // Wheel arches, splitters, cockpit glass and rear diffuser.
  poly(ink, -25, -14, 12, -14, 26, -10, 29, 0, 26, 10, 12, 14, -25, 14);
  poly(body, -23, -12, 14, -12, 26, -8, 26, 8, 14, 12, -23, 12);
  poly(c, -17, -11, 11, -12, 24, -7, 24, 7, 11, 12, -17, 11);
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(1, sign);
    rect(12, 10, 10, 4, ink);
    rect(-20, 10, 10, 4, ink);
    poly(bright, -17, 10, 10, 10, 18, 7, 12, 6, -17, 8);
    poly("#fff", 15, 10, 24, 7, 24, 4, 19, 5);
    rect(-24, 4, 3, 7, "#ff4e3d");
    rect(-27, 10, 6, 5, body);
    g.restore();
  }
  poly("#0b142b", -15, -7, 6, -8, 13, -5, 13, 5, 6, 8, -15, 7);
  poly("#506886", 6, -7, 12, -4, 12, 4, 8, 6);
  rect(-9, -7, 13, 14, c);
  rect(-22, -1, 13, 2, bright);
  rect(14, -1, 11, 2, bright);
  rect(-24, -15, 4, 30, ink);
  rect(-24, -14, 2, 28, c);
  if (p.contact) flare(0, 0, 22, gold);
  g.restore();
}
function hud(s) {
  const cars = s.cars;
  for (const p of cars) {
    const x = p.i ? 788 : 24,
      c = colors[p.i],
      lap = Math.min(3, 1 + Math.floor(p.s / length));
    poly("#050d20ee", x, 18, x + 388, 18, x + 370, 99, x, 99);
    rect(x, 18, 6, 81, c);
    text(p.i ? "02" : "01", x + 44, 48, 32, c, "center", "italic");
    text(Math.round(p.v * 66) + " km/h", x + 86, 48, 24, "white", "left", "italic");
    text(
      p.flash
        ? "反超"
        : p.pad
          ? "加速带"
          : p.boost
            ? "氮气喷射"
            : p.drift
              ? "漂移"
              : p.slip
                ? "跟车吸流"
                : "巡航",
      x + 300,
      48,
      20,
      p.pad || p.flash ? gold : c,
    );
    text("LAP  " + lap + " / 3", x + 21, 79, 16, "#f2f5ff", "left");
    text("N₂O", x + 125, 79, 15, c, "left");
    meter(x + 166, 75, 183, 8, p.nitro / 100, c);
  }
  const status = s.finished
    ? (s.snapshot().winner ? "粉方" : "蓝方") + "冲线"
    : s.frame < 66
      ? "起跑准备"
      : s.snapshot().situation;
  poly("#060c24dd", 427, 18, 773, 18, 752, 69, 448, 69);
  text(status, 600, 45, 22, gold);
  g.save();
  g.translate(487, 534);
  g.scale(0.19, 0.19);
  g.beginPath();
  for (let i = 0; i < length; i += 15) {
    const p = point(i);
    g.lineTo(p.x, p.y);
  }
  g.closePath();
  g.strokeStyle = "#091225da";
  g.lineWidth = 49;
  g.stroke();
  g.strokeStyle = "#d2ebff";
  g.lineWidth = 14;
  g.stroke();
  for (const p of cars) {
    const { x, y } = at(p.s, p.offset);
    oval(x, y, 39, 39, ink);
    oval(x, y, 29, 29, colors[p.i]);
  }
  g.restore();
  if (s.frame < 65 || s.finished) {
    rect(417, 293, 366, 91, "#050a22d9");
    if (s.finished) text(status, 600, 340, 41, gold, "center", "italic");
    else
      for (let i = 0; i < 5; i++) {
        const c = i <= s.frame / 13 ? "#ff535c" : "#374563";
        ring(464 + i * 68, 339, 23, c, 3);
        oval(464 + i * 68, 339, 17, 17, c);
      }
  }
}
mount((round, seed) => {
  const s = createApex(round, seed),
    surface = circuit();
  s.draw = () => {
    const [p, q] = s.cars.map((car) => at(car.s, car.offset));
    const zoom = Math.min(2.08, 993 / (Math.abs(p.x - q.x) + 146), 468 / (Math.abs(p.y - q.y) + 103));
    const mx = (p.x + q.x) / 2,
      my = (p.y + q.y) / 2;
    g.drawImage(stage, -mx * 0.18, -my * 0.18, 1420, 840);
    rect(0, 0, 1200, 700, "#030a2b36");
    g.save();
    g.translate(600, 357);
    g.scale(zoom, zoom);
    g.translate(-mx, -my);
    g.drawImage(surface, 0, 0, 1200, 700);
    for (const pad of pads) drawPad(pad, s.frame);
    for (const p of s.cars) car(p, s.frame);
    g.restore();
    hud(s);
  };
  return s;
});
