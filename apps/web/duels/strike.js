import { ctx as g, mount, colors } from "./runtime";
import { flare, ring, clamp } from "./arena-fx";
import { rect, text, poly, line, stage, ink, meter, oval, burst } from "./battle-art";
import { createStrike } from "./strike-sim.mjs";
import { drawFighter } from "./fighter";

const title = ["苍雷", "绯影"];
function hud(p, s) {
  const c = colors[p.i];
  g.save();
  g.translate(p.i ? 1200 : 0, 0);
  if (p.i) g.scale(-1, 1);
  poly("#081227eb", 24, 22, 548, 22, 517, 104, 24, 104);
  poly(c, 24, 22, 37, 22, 37, 104, 24, 104);
  meter(51, 60, 456, 21, p.hp / 100, p.hp > 25 ? c : "#ff963c", true);
  meter(51, 86, 456, 6, p.guard / 100, "#ffc765", true);
  for (let i = 0; i < 2; i++) {
    const x = 490 - 30 * i;
    poly(i < s.scores[p.i] ? "#ffdc5a" : "#425775", x, 30, x + 10, 40, x, 50, x - 10, 40);
  }
  poly("#060b1de6", 34, 617, 399, 617, 370, 666, 34, 666);
  meter(54, 633, 308, 15, p.energy / 100, p.energy === 100 ? "#ffdc5a" : c);
  for (let x = 1; x < 10; x++) rect(54 + 30.8 * x, 633, 2, 15, ink);
  g.restore();
  const side = p.i ? "right" : "left";
  text(title[p.i] + "   /   P" + (p.i + 1), p.i ? 1149 : 51, 41, 23, "#ffffff", side, "italic");
  text(p.hp + " HP", p.i ? 805 : 395, 42, 18, c);
  text(
    p.energy === 100 ? "MAX" : "气 " + p.energy,
    p.i ? 789 : 411,
    642,
    19,
    p.energy === 100 ? "#ffdc5a" : "#ffffff",
  );
  if (p.chain > 1 && s.scene.frame - p.lastHit < 57 && !s.scene.pause) {
    text(p.chain + " HIT", p.i ? 1135 : 65, 168, 51, ink, side, "italic");
    text(p.chain + " HIT", p.i ? 1133 : 67, 163, 51, c, side, "italic");
  }
}
function draw(s) {
  const { frame, freeze, round, hit, intro, pause } = s.scene;
  g.save();
  if (freeze && !pause) {
    const kick = freeze * (hit?.special ? 1.2 : 0.6);
    g.translate(Math.sin(freeze * 13) * kick, Math.cos(freeze * 11) * kick);
  }
  g.drawImage(stage, -10, -10, 1220, 720);
  rect(0, 0, 1200, 700, "#12163222");
  for (let i = 0; i < 29; i++) {
    const x = ((i * 239 + frame * (0.5 + (i % 3) * 0.29)) % 1250) - 22,
      y = (i * 67 + frame * 0.67) % 603;
    g.save();
    g.translate(x, y);
    g.rotate(i + frame * 0.05);
    oval(0, 0, 5, 2, "#ffbcbfa6");
    g.restore();
  }
  const mid = (s.fighters[0].x + s.fighters[1].x) / 2;
  g.translate(clamp(600 - mid, -190, 190) * 0.6, 0);
  for (const p of s.fighters)
    if (p.attack?.name === "super") {
      rect(-140, -10, 1480, 720, "#00062466");
      flare(p.x, 426, 215, colors[p.i]);
      text(p.i ? "绯焰破" : "雷光贯", p.x, 251, 29, "#fff", "center", "italic");
    }
  for (const p of s.fighters) drawFighter(p, s.scene, !!(pause && p.hp));
  if (hit && frame - hit.frame < 22 && !pause) {
    const { x, y, damage, special, deflected, broken } = hit;
    const t = 1 - (frame - hit.frame) / 22;
    const c = deflected ? "#79dfff" : special ? "#ff69bc" : "#ffae4c";
    flare(x, y, (special ? 128 : 75) * t, c);
    burst(x, y, special ? 137 : 80, t, c);
    ring(x, y, 17 + (1 - t) * 43, c + "bb", 3);
    const msg = (deflected ? "格挡 " : broken ? "破防 " : "") + "−" + damage;
    text(msg, x, y - 133 + 44 * t, 29, ink);
    text(msg, x, y - 136 + 44 * t, 29, "#fff6bb");
  }
  g.restore();
  s.fighters.forEach((p) => hud(p, s));
  poly("#060d23ed", 529, 61, 560, 16, 640, 16, 671, 61, 639, 111, 561, 111);
  text("ROUND", 600, 44, 15, "#a0badb");
  text(String(round).padStart(2, "0"), 600, 78, 43, "white", "center", "italic");
  if (pause || intro) {
    const result = s.finished
      ? title[s.scores.indexOf(2)] + "  WINS"
      : s.fighters.every((p) => !p.hp)
        ? "双倒重赛"
        : "K.O.";
    const msg = pause ? result : intro > 22 ? "ROUND " + round : "FIGHT";
    poly("#080b21d9", 352, 192, 874, 192, 845, 285, 323, 285);
    text(msg, 600, 246, 65, "#90123a", "center", "italic");
    text(msg, 600, 238, 65, "#ffe69d", "center", "italic");
  }
}

mount(() => {
  const s = createStrike();
  s.draw = () => draw(s);
  return s;
});
