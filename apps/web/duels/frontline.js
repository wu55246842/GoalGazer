import { ctx as g, mount, colors } from "./runtime";
import { flare, ring } from "./arena-fx";
import { rect, text, poly, line, stage, ink, meter, oval, burst } from "./battle-art";
import { createFrontline, hqMax, worldX, roads, types } from "./frontline-sim.mjs";

const metal = "#57718a",
  ice = "#c5dcea",
  gold = "#ffcb55";
const armor = ["#166889", "#8b2c56"];
function block(x, y, w, h, top, side = "#182b3b") {
  rect(x - 2, y - 2, w + 4, h + 8, ink);
  rect(x, y, w, h + 4, side);
  rect(x, y, w, h, top);
  rect(x, y, w, 2, "#ffffff70");
  rect(x + w - 3, y, 3, h, "#10213466");
}
function depot(t, tick) {
  const c = colors[t.side],
    a = armor[t.side];
  g.save();
  g.translate(t.x, 350);
  g.scale(t.side ? -1 : 1, 1);
  // HQ with reinforced roof, radar and two modular refinery bays.
  oval(5, 13, 86, 68, "#0009");
  block(-60, -46, 120, 94, a);
  for (const d of [-1, 1]) {
    block(-70, d * 37 - 15, 36, 26, metal);
    block(29, d * 37 - 15, 40, 26, metal);
    rect(34, d * 37 - 8, 29, 4, c);
    for (let j = 0; j < 4; j++) rect(-63 + j * 6, d * 37 - 6, 3, 11, ink);
  }
  block(-37, -34, 74, 64, "#455a70");
  oval(0, 0, 29, 29, ink);
  ring(0, 0, 24, c, 4);
  g.save();
  g.rotate(tick * 0.036);
  poly(c, 0, 0, 21, -6, 16, -14, 7, -20, 0, -21);
  line(ice, 2, 0, 0, 21, 0);
  g.restore();
  oval(0, 0, 7, 7, ice);
  for (let j = 0; j < 2; j++) {
    const y = j ? 91 : -91;
    if (j < t.level) {
      block(-32, y - 14, 64, 27, metal);
      for (const x of [-19, 0, 19]) {
        oval(x, y, 8, 10, ink);
        oval(x, y, 6, 7, gold);
      }
    } else {
      rect(-30, y - 10, 60, 20, "#08111f9c");
      if (t.build && t.level === j) meter(-27, y - 3, 54, 6, 1 - t.build / 94, gold);
    }
  }
  if (t.flash) flare(0, 0, 100, "#ff822d");
  g.restore();
  meter(t.x - 60, 279, 120, 7, t.hp / hqMax, c);
  if (!t.hp) {
    flare(t.x, 350, 118, "#ff7527");
    burst(t.x, 350, 84, 0.58, gold);
  }
}
function ore(t) {
  const c = colors[t.side];
  g.save();
  g.translate(worldX(t.side, 115), 600);
  g.scale(t.side ? -1 : 1, 1);
  block(-43, -19, 70, 35, armor[t.side]);
  rect(-28, -9, 46, 18, ink);
  for (let j = 0; j < 3; j++) rect(-24 + 14 * j, -4, 8, 8, c);
  for (let i = 0; i < 13; i++) {
    const x = 240 + ((i * 53) % 81),
      y = -12 + ((i * i * 7) % 44);
    poly("#ab5c1f", x - 9, y, x - 3, y - 23, x + 6, y - 28, x + 10, y - 8, x, y + 5);
    poly(i % 2 ? gold : "#ff9a29", x - 3, y - 23, x + 6, y - 28, x + 1, y, x - 8, y);
    line("#fff1ad", 2, x - 8, y - 2, x - 3, y - 23, x + 6, y - 28);
  }
  const progress = t.miner / 120;
  g.translate(57 + Math.min(1, 2.35 * Math.min(progress, 1 - progress)) * 153, 0);
  if (progress > 0.5) g.scale(-1, 1);
  block(-22, -12, 43, 22, metal);
  block(5, -11, 16, 20, c);
  rect(11, -8, 5, 14, ink);
  rect(-19, -9, 22, 16, progress > 0.5 ? gold : "#122539");
  for (const y of [-15, 9]) for (const x of [-17, 7]) rect(x, y, 12, 6, ink);
  g.restore();
}
function vehicle(u) {
  const c = colors[u.side],
    a = armor[u.side],
    s = u.kind;
  g.save();
  g.translate(u.x, u.y);
  oval(1, 6, 24, 17, "#0009");
  if (s === 3) {
    block(-22, -22, 44, 44, metal);
    block(-16, -16, 32, 32, a);
    for (const n of [-1, 1]) rect(-20, n * 19 - 2, 40, 4, c);
  } else {
    g.save();
    if (u.side) g.scale(-1, 1);
    if (s === 0) g.scale(0.79, 0.79);
    for (const y of [-16, 9]) {
      rect(-21, y, 42, 9, ink);
      for (let j = -18; j < 20; j += 6) rect(j, y + 1, 3, 6, metal);
    }
    block(-18, -10, 35, 20, a);
    rect(-18, -10, 5, 19, c);
    rect(15, -9, 3, 5, "#fff9c0");
    rect(15, 4, 3, 5, "#fff9c0");
    g.restore();
  }
  g.rotate(u.angle);
  if (s === 2) {
    block(-17, -12, 32, 24, "#394862");
    for (const y of [-8, 0, 8]) {
      rect(-14, y - 2, 25, 5, c);
      poly("#fff", 12, y - 3, 20, y, 12, y + 3);
    }
  } else {
    const length = [21, 32, 0, 29][s];
    for (const y of s === 3 ? [-6, 6] : [0]) {
      rect(3, y - 4, length - u.fire, 8, ink);
      rect(4, y - 2, length - u.fire, 4, ice);
    }
    oval(0, 0, s === 0 ? 8 : 13, s === 0 ? 8 : 13, ink);
    oval(0, 0, s === 0 ? 6 : 10, s === 0 ? 6 : 10, c);
    rect(-5, -4, 9, 8, a);
    if (u.fire) flare(length + 4, 0, u.fire * 5, "#ffde6c");
  }
  if (u.flash) flare(0, 0, u.flash * 6, "#ffdc91");
  g.restore();
  if (s === 3 || u.hp < types[s].hp) meter(u.x - 18, u.y - (s === 3 ? 32 : 24), 36, 3, u.hp / types[s].hp, c);
}
function draw(s) {
  g.drawImage(stage, 0, 0, 1200, 700);
  rect(0, 0, 1200, 700, "#061d302d");
  roads.forEach((y, i) => {
    const owner = s.posts[i],
      c = owner === 0 ? ice : colors[owner > 0 ? 0 : 1];
    rect(166, y - 40, 868, 80, "#bde2ff08");
    g.setLineDash([8, 12]);
    for (const d of [-40, 40]) line("#dce7d939", 1, 166, y + d, 1034, y + d);
    g.setLineDash([]);
    ring(600, y, 59, c + "76", 2);
    const by = y + (i ? -1 : 1) * 80;
    poly(ink, 583, by, 600, by - 17, 617, by, 600, by + 17);
    poly(c, 590, by, 600, by - 10, 610, by, 600, by + 10);
    ring(600, by, 20, c, 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.abs(owner)) / 60);
    text(i ? "B" : "A", 600, by, 13, ink);
  });
  for (const t of s.teams) {
    depot(t, s.tick);
    ore(t);
  }
  for (const u of s.units) vehicle(u);
  for (const b of s.shots) {
    const t = 1 - b.life / b.total;
    const arc = b.kind === 4 ? 268 : b.kind === 2 ? 75 : 0;
    const x = b.fromX + (b.x - b.fromX) * t,
      y = b.fromY + (b.y - b.fromY) * t - 4 * arc * t * (1 - t);
    const a = Math.atan2(b.y - b.fromY - 4 * arc * (1 - 2 * t), b.x - b.fromX);
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const c = colors[b.side];
    if (b.kind === 4) {
      line("#fff2d660", 9, -85, 0, 0, 0);
      flare(-12, 0, 37, "#ff9d39");
      poly(ice, -15, -6, 7, -6, 22, 0, 7, 6, -15, 6);
      rect(-10, -6, 6, 12, c);
    } else {
      line(c, 3, -16, 0, 0, 0);
      oval(0, 0, 5, 3, "#fff6be");
    }
    g.restore();
  }
  for (const p of s.sparks) {
    const f = Math.min(1, p.life / 10);
    flare(p.x, p.y, p.size * f, "#ff7529");
    burst(p.x, p.y, p.size, f, gold);
  }
  for (const t of s.teams) {
    const c = colors[t.side],
      x = t.side ? 808 : 22;
    rect(x, 15, 370, 77, "#06131fe6");
    rect(x, 15, 5, 77, c);
    text((t.side ? "粉" : "蓝") + "方指挥部   " + t.hp, x + 18, 39, 20, c, "left");
    text("◆ " + t.funds + "   Lv." + (1 + t.level), x + 354, 39, 17, gold, "right");
    meter(x + 18, 60, 212, 9, t.hp / hqMax, c);
    text("导弹", x + 255, 66, 15, ice);
    meter(x + 280, 62, 75, 7, t.charge / 760, gold);
    if (t.until > s.tick) {
      rect(x + 94, 104, 180, 30, "#040e1cba");
      text(t.notice, x + 184, 119, 17, gold);
    }
  }
  rect(484, 20, 232, 47, "#06131fe6");
  text(s.finished ? (s.teams[0].hp ? "蓝方" : "粉方") + "占领矿区" : "前哨控制  /  A + B", 600, 44, 19, ice);
}
mount((round, seed) => {
  const s = createFrontline(round, seed);
  s.draw = () => draw(s);
  return s;
});
