import {
  g,
  pen,
  C,
  ink,
  white,
  rect,
  line,
  poly,
  disk,
  ring,
  grad,
  glow,
  star,
  text,
  bar,
  local,
  gem,
  sparks,
  scene,
  palette,
} from "./art";
import { drawFighter } from "../duels/fighter";
import { arena, clamp, mix } from "./arena.mjs";
import { mount, ctx } from "../duels/runtime";
import { display } from "../lib/frame-language";
const PI = Math.PI;
function stage(s) {
  const { edge: x, t, k } = s;
  const accent = palette(s.idx)[2];
  if (k === 0)
    for (const x of [126, 1000]) {
      for (const n of [0, 1, 2]) {
        let y = 259 + 62 * n,
          w = 67 + 22 * n;
        poly(
          ink,
          x - w,
          y,
          x,
          y - 61,
          x + w,
          y,
          x + w * 0.7,
          y + 5,
          x + w * 0.6,
          y + 70,
          x - w * 0.6,
          y + 70,
          x - w * 0.7,
          y + 5,
        );
        line(accent, 3, x - w, y, x, y - 61, x + w, y);
        for (let j = -2; j <= 2; j++) rect(x + 18 * j - 5, y + 11, 10, 17, "#ffaa45");
      }
    }
  rect(x, 516, 1200 - 2 * x, 112, grad(516, 112, "#101428", "#2c2e47", ink), 0, "#ffefda88", 3);
  for (let i = 0; i < 23; i++) {
    const a = x + (i * (1200 - x * 2)) / 22;
    line("#ffffff30", 2, a, 516, a + (a - 600) * 0.18, 628);
  }
  for (let i = 0; i < 4; i++) line("#ffffff45", 1, x, 520 + i * i * 9, 1200 - x, 520 + i * i * 9);
  rect(x, 618, 1200 - 2 * x, 7, accent);
  rect(x, 628, 1200 - 2 * x, 94, ink);
  if (k === 1) {
    for (const j of [x, 1200 - x]) {
      line(C[1], 6, j, 511, j, 627);
      glow(j, 575, 93, C[1]);
    }
  }
  if (k === 3) {
    const q = t % 164;
    disk(s.vent, 561, 100, "#ff572484", 19);
    if (q >= 135) {
      for (let i = 0; i < 22; i++) {
        let X = s.vent + Math.sin(i * 75 + t / 5) * 70,
          Y = 548 - i * 12;
        poly(i % 2 ? C[2] : C[5], X - 26, 561, X, Y, X + 23, 561);
        glow(X, Y, 60, C[5], 0.24);
      }
    } else ring(s.vent, 558, 33 + q * 0.4, "#ffb873", 3);
  }
  if (k === 4)
    for (const h of s.ghosts) {
      g.save();
      g.globalAlpha = 0.45;
      drawFighter(
        {
          ...s.players[h.i],
          x: h.x + (h.i ? -1 : 1) * 32,
          attack: { age: s.t - h.t, wind: 28, name: "cross" },
        },
        { frame: t },
      );
      g.restore();
    }
  for (const a of s.players) {
    drawFighter(a, { frame: t }, a.i === s.winner);
    bar(a.x - 76, 604, 152, 7, Math.max(0, a.guard) / 56, C[a.i]);
    if (k === 2) for (let i = 0; i < a.charge; i++) gem(a.x - 48 + i * 24, 315, 10, C[2]);
    if (k === 1 && a.air) ring(a.x, 394, 146, C[1 - a.i], 4, t * 0.1, t * 0.1 + 4.8);
    if (k === 0) {
      const l = a.attack ? clamp((a.attack.age - a.attack.wind + 7) / 14, 0, 1) : 0;
      local(a.x + a.dir * 62, 427, 0, () => {
        g.scale(a.dir, 1);
        g.rotate(-1.29 + l * 1.98);
        rect(-40, -6, 63, 12, ink, 5);
        rect(13, -19, 7, 38, C[2]);
        poly(C[a.i], 21, -6, 193, -5, 221, -15, 193, 4, 21, 6);
        line(white, 3, 22, 3, 193, 1, 216, -12);
      });
      if (l > 0 && l < 1) ring(a.x, 427, 209, white, 4, a.i ? 2.6 : -1.8, a.i ? 4.8 : 0.5);
    }
    if (a.burn > 0 || k === 2)
      for (let j = 0; j < (a.burn ? 13 : a.charge); j++)
        star(a.x + Math.cos(j * 12 + t * 0.06) * 84, 555 - ((t * 3 + 42 * j) % 187), 12, C[2]);
    bar(a.x - 76, 588, 152, 11, a.energy / 100, C[2]);
  }
}
function sigil(x, y, suit, r, c) {
  local(
    x,
    y,
    0,
    () => {
      if (!suit) {
        star(0, 0, 46, c, 9, 0.64);
        disk(0, 0, 27, ink);
        disk(0, 0, 21, c);
        star(0, 0, 16, white);
      } else if (suit === 1) {
        disk(0, 0, 37, c);
        disk(13, -9, 30, ink);
        star(21, -12, 19, white);
      } else {
        poly(c, 0, -44, 43, 29, -43, 29);
        poly(ink, 0, -23, 23, 19, -23, 19);
        gem(0, 5, 16, white);
      }
    },
    r / 50,
  );
}
function card(x, y, b, selected, scale = 1, rot = 0) {
  const c = [C[2], C[4], C[3]][b.suit];
  local(
    x,
    y,
    rot,
    () => {
      if (selected) glow(0, 0, 142, c, 0.5);
      rect(-62, -95, 132, 205, "#01041493", 15);
      rect(
        -66,
        -100,
        132,
        200,
        grad(-100, 200, c, ink, ink, c),
        13,
        selected ? white : c,
        selected ? 4 : 1.5,
      );
      rect(-60, -94, 120, 188, "#080c22ed", 10, c + "88", 1);
      for (let j = 0; j < 6; j++) ring(0, 0, 26 + j * 8, c + "2d");
      for (let j of [-1, 1]) {
        line(c, 1, -55, 66 * j, 55, 66 * j);
        gem(j * 36, 79 * j, 8, c);
      }
      text(b.rank, -40, -73, 29, c);
      text(String(b.rank).padStart(2, "0"), 0, 78, 16, c);
      sigil(0, 0, b.suit, 47, c);
    },
    scale,
  );
}
function deck(s) {
  const { players: p, t, cardAt, handNo: n, k } = s;
  if (k) rect(0, 0, 1200, 700, ["", "#270322a9", "#391e2399", "#1306379d", "#031a3faa"][k]);
  for (let i = 0; i < 2; i++) {
    const x = i ? 1027 : 173,
      c = C[i];
    if (k === 1) {
      const v = s.scores[i] / 70;
      disk(x, 173, 62, ink);
      ring(x, 173, 58, c, 6, -PI / 2, -PI / 2 + v * 2 * PI);
      glow(x, 173, 67 + 9 * Math.sin(t * 0.1), C[1]);
      poly(C[1], x, 201, x - 33, 165, x - 23, 148, x, 156, x + 23, 148, x + 33, 165);
    } else if (k === 2) {
      for (let j = 0; j < p[i].mana; j++) {
        let y = 212 - j * 10;
        disk(x, y + 5, 40, "#b8641e", 11);
        disk(x, y, 40, C[2], 11);
        disk(x, y, 26, "#e8872b", 6);
      }
      for (const a of [x - 85, x + 85]) {
        line(C[2], 2, a, 0, a, 149);
        disk(a, 160, 21, C[5], 32);
        glow(a, 160, 51, C[5]);
        line(C[2], 5, a, 191, a, 211);
      }
    } else if (k === 3) {
      for (let j = 0; j < 3; j++) {
        const X = x + Math.cos((j * PI * 2) / 3 + t * 0.01) * 62,
          Y = 174 + Math.sin((j * PI * 2) / 3 + t * 0.01) * 51;
        glow(X, Y, 47, c);
        sigil(X, Y, j, 30, p[i].forge[j] ? C[2] : "#8c91b0");
      }
      gem(x, 174, 26, white);
    } else if (k === 4) {
      const lane = n % 4 === 0 && s.season ? s.season : p.map((a) => a.lanes);
      for (let j = 0; j < 3; j++) {
        const X = x - 69 + 69 * j;
        const v = lane[i][j],
          lead = v > lane[1 - i][j];
        poly(lead ? c : ink, X - 25, 100, X + 25, 100, X + 25, 207, X, 233, X - 25, 207);
        sigil(X, 152, j, 20, lead ? ink : white);
        text(v, X, 194, 18, lead ? ink : c);
      }
    }
  }
  const f = clamp((t - cardAt) / 30, 0, 1),
    h = 1 - (1 - f) ** 3;
  rect(266, 257, 668, 186, "#05081b84", 75, "#fff2");
  for (let i = 0; i < 2; i++) {
    const c = C[i],
      a = p[i],
      y = i ? 553 : 147;
    for (let j = 0; j < 4; j++) {
      const u = j === s.plans[i] % 4,
        sign = i ? -1 : 1;
      const x = 357 + 162 * j;
      card(
        x,
        y + sign * (u ? 32 : 13) + Math.sin(t * 0.06 + j) * 2,
        a.hand[j],
        u,
        0.77,
        (j - 1.5) * sign * 0.065,
      );
      text(j, x, y + sign * 102, 15, c);
    }
    if (a.used)
      card(
        mix(357 + a.used.index * 162, i ? 761 : 439, h),
        mix(y, 350, h),
        a.used,
        true,
        0.87,
        h * (i ? 0.15 : -0.15),
      );
    for (let j = 0; j < 3; j++) {
      const X = i ? 1027 : 173,
        Y = 297 + 57 * j;
      const level =
        k === 4
          ? a.lanes[j]
          : k === 3
            ? a.forge[j]
            : j === 0
              ? k === 1
                ? Math.max(0, s.scores[i])
                : a.mana
              : j === 1
                ? (s.value?.[i] ?? 0)
                : k === 1 && a.used?.style === 2
                  ? 4
                  : k === 1
                    ? 0
                    : s.scores[i];
      rect(X - 90, Y - 21, 180, 44, "#070d26cd", 9, c + "70");
      sigil(X - 61, Y, j, 17, c);
      text(
        (k === 3
          ? ["I", "II", "III"]
          : k === 4
            ? ["L", "M", "R"]
            : k === 1
              ? ["HP", "ATK", "DEF"]
              : ["◆", "ATK", "★"])[j],
        X - 17,
        Y,
        16,
        "#aabbd3",
      );
      text(level, X + 46, Y, 22, c);
    }
  }
  disk(600, 350, 74, ink);
  ring(600, 350, 77, C[2], 2);
  ring(600, 350, 71, C[2], 6, -PI / 2, -PI / 2 + (6.28 * (t - s.cardAt)) / (s.handNo ? 165 : 114));
  if (k === 0 || k === 2) sigil(600, 337, s.trump, 42, C[2]);
  else star(600, 333, 38, C[k + 1], 5);
  text(
    k === 2 ? "+" + (s.prize + s.pot) : k === 4 ? 1 + (n % 4) + " / 4" : "#" + (n + 1),
    600,
    385,
    21,
    C[2],
  );
}
function network(s) {
  const { nodes, k, t } = s;
  if (!k) {
    rect(0, 0, 1200, 700, "#023858cd");
    for (let j = 0; j < 170; j++) {
      let X = (j * 272.46 + t * 0.36) % 1200,
        Y = 116 + ((j * 87.1) % 480);
      line("#9affff4f", 1, X, Y, X + 23, Y);
    }
  }
  for (let a of nodes)
    for (let b of nodes)
      if (a.j < b.j && Math.hypot(a.x - b.x, a.y - b.y) < 451) {
        const c = a.owner === b.owner && a.owner >= 0 ? C[a.owner] : "#8fcafa";
        line(ink, k === 2 ? 10 : 5, a.x, a.y, b.x, b.y);
        g.setLineDash(k === 2 ? [5, 6] : [11, 9]);
        g.lineDashOffset = -t / 4;
        line(c + "91", k === 2 ? 7 : 2, a.x, a.y, b.x, b.y);
        g.setLineDash([]);
      }
  for (const n of nodes) {
    const { x, y, j } = n,
      c = n.owner < 0 ? "#dec18a" : C[n.owner],
      r = n.home ? 78 : 54;
    if (k === 0) {
      disk(x, y, r + 34, "#6fffe956", (r + 38) * 0.68);
      disk(x, y, r + 26, "#eee5ad", (r + 26) * 0.68);
      disk(x, y, r + 17, "#4cb493", (r + 20) * 0.66);
    }
    glow(x, y, r * 2.1, c, 0.34);
    local(x, y, t * 0.004, () => {
      for (let i = 0; i < 6; i++) ring(0, 0, r + 10, c, 3, (i * PI) / 3, (i * PI) / 3 + 0.84);
    });
    disk(x, y + 11, r, ink);
    disk(x, y, r, grad(y - r, 2 * r, "#30475a", ink));
    ring(x, y, r, c, 3);
    if (k === 3) {
      for (let l = 0; l < 9; l++)
        disk(x + Math.cos(l * 2.4) * r * 0.53, y + Math.sin(l * 2.4) * r * 0.56, 13, c + "55");
      if (j === s.blight) ring(x, y, r + 18, C[5], 9);
    } else if (k === 1 || k === 4) {
      star(x, y - 10, r * 0.8, c + "aa", k === 1 ? 5 : 8);
      gem(x, y - 23, r * 0.44, c);
    } else
      for (let l = -1; l <= 1; l++) {
        const Y = y - 22 - Math.abs(l) * -9;
        rect(x + l * 24 - 12, Y - 17, 24, 43, "#384361", 4, c, 1);
        poly(c, x + l * 24 - 16, Y - 13, x + l * 24, Y - 30, x + l * 24 + 16, Y - 13);
        rect(x + l * 24 - 4, Y, 8, 12, c);
      }
    rect(x - 37, y + 10, 74, 36, ink, 8, c);
    text(n.n, x, y + 27, 24, c);
    text(n.home ? "HQ" : "0" + j, x, y - r - 24, 19, white);
  }
  for (const a of s.packets) {
    local(a.x, a.y, Math.atan2(a.dst.y - a.src.y, a.dst.x - a.src.x), () => {
      for (let j = 0; j < Math.min(5, Math.ceil(a.n / 3)); j++) {
        const X = -17 * (j % 3),
          Y = [0, 15, -15, 28, -28][j];
        poly(ink, X - 15, Y - 10, X + 17, Y, X - 15, Y + 10);
        poly(C[a.i], X - 11, Y - 7, X + 14, Y, X - 11, Y + 7, X - 6, Y);
        glow(X - 11, Y, 16, C[a.i]);
      }
    });
    text(a.n, a.x, a.y - 29, 17);
  }
}
function battery(s) {
  if (s.k === 2) {
    poly("#627087", 480, 620, 535, s.ridge, 662, s.ridge, 724, 624);
    poly("#c2f2ff", 535, s.ridge, 662, s.ridge, 673, s.ridge + 34, 600, s.ridge + 17, 520, s.ridge + 54);
  }
  for (let a of s.mounts) {
    const { x, y, i } = a,
      c = a.hp ? C[i] : "#49516a";
    if (s.k === 3) {
      poly(ink, x - 125, y + 19, x + 137, y + 19, x + 87, y + 73, x - 79, y + 73);
      line(c, 5, x - 110, y + 40, x + 110, y + 40);
      rect(x - 26, y - 73, 46, 77, ink);
      line(c, 3, x, y - 68, x, y - 123);
    } else {
      poly(ink, x - 95, y + 15, x + 95, y + 15, x + 64, y + 72, x, y + 137, x - 71, y + 69);
      rect(x - 92, y + 19, 184, 16, c, 5);
      for (let j = -1; j <= 1; j++) rect(x + 32 * j - 6, y + 44, 12, 31, c);
    }
    if (!a.hp) continue;
    glow(x, y, 108, c, 0.25);
    local(x, y, a.angle, () => {
      rect(-31, -16, 131, 32, ink, 6);
      rect(-26, -11, 117, 22, "#72839a", 4);
      rect(46, -17, 47, 34, c, 5);
      rect(51, -9, 48, 18, ink);
      line(white, 4, 6, -10, 81, -10);
    });
    disk(x, y, 38, ink);
    ring(x, y, 31, c, 7);
    gem(x, y, 21, c);
    bar(x - 56, y + 59, 112, 10, a.hp / (s.k === 2 ? 40 : 120), c);
    if (s.k === 0)
      for (let j = 0; j < Math.ceil(s.armor[i] / 5); j++) {
        const start = 0.23 + j * 0.47 + (i ? 0 : PI);
        ring(x, y, 101, c, 12, start, start + 0.4);
      }
    if (s.k === 4) ring(x, y, 122, c + "af", 4 + Math.floor(s.shield[i] * 0.04));
  }
  for (const b of s.targets) {
    glow(b.x, b.y, 88, C[2]);
    gem(b.x, b.y, 38, C[2]);
  }
  for (const b of s.shots) {
    let x = b.x,
      y = b.y;
    for (const [u, v] of b.history.slice().reverse()) {
      line(C[b.i] + "ad", 4, x, y, u, v);
      x = u;
      y = v;
    }
    glow(b.x, b.y, 32, C[b.i]);
    disk(b.x, b.y, 7, white);
  }
  text("WIND  " + (s.wind * 1000).toFixed(1), 600, 126, 19, C[2]);
}
export function jet(x, y, angle, c, scale = 1) {
  local(
    x,
    y,
    angle,
    () => {
      glow(-32, 0, 40, c);
      poly(c, -17, -7, -64, 0, -17, 7);
      poly(ink, -28, 0, -43, -15, -24, -15, -33, -44, 14, -11, 50, 0, 14, 11, -33, 44, -24, 15, -43, 15);
      for (const d of [-1, 1]) {
        poly(c, -26, 37 * d, -13, 10 * d, 13, 9 * d);
        poly("#d2edff", -28, 11 * d, -35, 27 * d, -6, 14 * d, 13, 4 * d, 2, 0);
        rect(-27, d * 12 - 3, 26, 6, c);
      }
      poly("#90b1cb", -28, -10, 10, -8, 46, 0, 10, 8, -28, 10);
      poly(white, -28, -10, 10, -8, 46, 0, -25, 0);
      disk(7, 0, 13, ink, 6);
      disk(10, -2, 8, c, 3);
    },
    scale,
  );
}
function chase(s) {
  const { k, t } = s;
  if (k === 2) {
    glow(600, 350, 225, C[5]);
    disk(600, 350, 71, C[2]);
    ring(600, 350, 84, C[2], 3);
    for (let j = 0; j < 4; j++)
      ring(600, 350, 104 + j * 33, C[2] + "80", 2, t * 0.02 + 1.5 * j, t * 0.02 + 1.5 * j + 2.5);
  }
  if (k === 1 || k === 4) {
    if (k === 1)
      for (let i = 0; i < 2; i++) {
        const x = i ? 1090 : 110;
        ring(x, 350, 79, C[i], 4);
        star(x, 350, 42, C[i], 8);
      }
    let { x, y } = s.relic;
    glow(x, y, 90, C[2]);
    gem(x, y, 26, C[2]);
    ring(x, y, 34 + 5 * Math.sin(t / 10), C[2], 2);
  }
  for (const a of s.players) {
    const c = C[a.i];
    a.trail.forEach(([x, y], i) => disk(x, y, 2 + i * 0.23, c + "45"));
    if (k === 1)
      local(a.x, a.y, a.angle, () => {
        poly(c, -60, -25, -32, 0, -60, 25);
        disk(0, 0, 54, ink, 28);
        disk(1, 0, 51, c, 24);
        disk(1, 4, 47, "#152e5a", 17);
        for (let j = -1; j <= 1; j++) {
          disk(23 * j, 2, 9, white);
          disk(23 * j, 2, 6, "#228be4");
        }
        for (let j = 1; j <= 7; j++)
          ring(-60 - j * 13, Math.sin(t * 0.09 + j) * 12, 2 + j * 0.65, "#c2ffff9f", 2);
      });
    else if (k === 4)
      local(a.x, a.y, a.angle, () => {
        for (let j of [-1, 1]) {
          poly(c, -56, 0, -17, j * 49, 11, j * 17, 66, 0);
          poly(ink, -46, 0, -16, j * 36, 13, j * 11, 50, 0);
        }
        glow(-14, 0, 59, c);
        gem(0, 0, 27, white);
        gem(0, 0, 19, c);
      });
    else jet(a.x, a.y, a.angle, c, 1.36);
    if (k === 3)
      for (let j = 0; j < a.drones; j++)
        jet(
          a.x + Math.cos(t * 0.04 + 2.1 * j) * 79,
          a.y + Math.sin(t * 0.04 + 2.1 * j) * 79,
          a.angle,
          c,
          0.52,
        );
    if (a.cargo) gem(a.x, a.y - 62, 21, C[2]);
    ring(a.x, a.y, 53, c + "90", 4, 0, a.shield * 0.096);
  }
  for (const b of s.shots) {
    glow(b.x, b.y, 22, C[b.i]);
    line(C[b.i], 5, b.x, b.y, b.x - b.vx * 2.1, b.y - b.vy * 2.1);
    disk(b.x, b.y, 4, white);
  }
}
function field(s) {
  const { k, t, ball: b } = s;
  if (k < 2) {
    rect(0, 568, 1200, 160, grad(568, 140, k ? "#71667f" : "#ffe0ad", ink));
    for (let i = 0; i < 21; i++) line("#10152c59", 2, 60 * i, 568, 60 * i + (i - 10) * 13, 700);
    if (!k) {
      rect(591, 365, 18, 203, white, 5);
      rect(579, 365, 42, 17, C[5], 5);
    } else
      for (const [i, h] of s.hoops.entries()) {
        const x = i ? 1152 : 48;
        rect(x - 6, h.y - 91, 12, 336, C[i]);
        rect(x - 10, h.y - 103, 20, 116, white, 4);
        for (let j = 0; j < 10; j++)
          line("#fff9", 2, h.x - 47 + j * 11, h.y, h.x + Math.sin(j) * 37, h.y + 66);
        rect(h.x - 53, h.y - 5, 106, 10, C[5], 4);
      }
    for (const a of s.players) {
      g.save();
      g.translate(a.x, a.y + 40);
      g.scale(0.55, 0.55);
      g.translate(-a.x, -572);
      drawFighter(
        {
          ...a,
          hp: 1,
          dir: a.x < b.x ? 1 : -1,
          walk: 1,
          step: t,
          air: 0,
          stun: 0,
          attack: a.vy ? { name: "upper", age: 10, wind: 10 } : null,
        },
        { frame: t },
      );
      g.restore();
    }
  } else {
    rect(37, 99, 1126, 502, "#071831b8", 42, "#f9ffffac", 4);
    line("#ffffff6b", 3, 600, 101, 600, 599);
    ring(600, 350, 115, "#ffffff5b", 3);
    for (let i = 0; i < 2; i++) {
      const a = s.players[i];
      ring(i ? 1110 : 90, 350, 179, C[i] + "6f", 4, i ? 1.6 : -1.55, i ? 4.7 : 1.56);
      let h = Math.max(12, 72 - s.rally * 9);
      rect(a.x - 12, a.y - h, 24, h * 2, C[i], 10, white, 3);
      glow(a.x, a.y, 87, C[i], 0.32);
    }
    if (k === 3)
      for (const a of s.pins) {
        disk(a.x, a.y, a.r, ink);
        ring(a.x, a.y, a.r, C[2], 4);
        star(a.x, a.y, 19, C[2], 5);
        glow(a.x, a.y, 70, C[2], t - a.hit < 15 ? 0.95 : 0.22);
      }
    if (k === 4)
      for (const a of s.blocks)
        if (a.alive) {
          if (a.radius > 24)
            rect(
              a.x - 23,
              Math.max(111, a.y - a.radius),
              46,
              Math.min(589, a.y + a.radius) - Math.max(111, a.y - a.radius),
              C[a.i] + "52",
              6,
              C[a.i],
              1,
            );
          rect(a.x - 19, a.y - 24, 38, 48, C[a.i], 6, white, 2);
        }
  }
  b.tail.forEach(([x, y], j) => disk(x, y, j * 0.56, C[2] + "65"));
  glow(b.x, b.y, 62, C[2]);
  disk(b.x, b.y, k === 1 ? 22 : 17, k === 1 ? C[5] : white);
  ring(b.x, b.y, k === 1 ? 20 : 16, C[2], 3);
  if (k < 2)
    local(b.x, b.y, t * 0.09, () => {
      line(ink, 2, 0, -16, 0, 16);
      ring(-17, 0, 19, ink, 2, -0.85, 0.85);
    });
}
const sets = [
  ["peak", "city", "dock", "peak", "snow"],
  ["table", "city", "peak", "space", "snow"],
  ["sea", "peak", "city", "peak", "city"],
  ["peak", "space", "snow", "sea", "dock"],
  ["peak", "sea", "space", "space", "city"],
  ["sea", "city", "peak", "table", "space"],
];
export function paint(s, canvas) {
  pen(canvas);
  const { k, idx, def, t } = s;
  if (!s.layer) s.layer = scene(idx, sets[def.group][k]);
  g.save();
  g.drawImage(s.layer, 0, 0);
  if (def.group === 2 || def.group === 4) rect(0, 0, 1200, 700, "#060d266d");
  for (let i = 0; i < 53; i++)
    disk((i * 83.5 + t * 0.32) % 1200, (800 + i * 138 - ((t * 0.35) % 700)) % 700, (i % 3) + 0.4, "#fff6");
  [stage, deck, network, battery, chase, field][def.group](s);
  sparks(s);
  for (let i = 0; i < 2; i++) {
    const x = i ? 761 : 26,
      c = C[i],
      a = def.group === 1;
    rect(x, 19, 413, 66, "#050c20ef", 13, c + "6a", 2);
    rect(x + 11, 32, 5, 37, c, 2);
    text("P" + (i + 1), x + 47, 48, 22, c);
    text(Math.max(0, Math.floor(s.scores[i])), x + 103, 47, 32, white, 83);
    text(
      s.preview
        ? s.preview[def.move[s.plans[i] % 4]] + " · " + s.preview[def.shot[Math.floor(s.plans[i] / 4)]]
        : display(def.move[s.plans[i] % 4] + " · " + def.shot[Math.floor(s.plans[i] / 4)]),
      x + 270,
      47,
      19,
      c,
      252,
    );
    const max =
      def.group === 0
        ? 150
        : def.group === 1
          ? [3, 70, 12, 3, 3][k]
          : def.group === 2
            ? [7, 15, 4, 5, 100][k]
            : def.group === 3
              ? k === 1
                ? 5
                : 120
              : def.group === 4
                ? [120, 4, 120, 120, 20][k]
                : [5, 6, 5, 4, 6][k];
    bar(x + 30, 66, 362, 10, s.scores[i] / max, c);
  }
  rect(451, 19, 298, 66, "#06091bef", 14, "#ffdfaa77");
  text(def.en.toUpperCase(), 600, 42, 21, white, 274);
  text(Math.floor(t / 3600) + ":" + String(Math.floor(t / 60) % 60).padStart(2, "0"), 600, 68, 17, C[2]);
  if (s.winner >= 0) {
    rect(258, 277, 684, 142, "#030718ed", 22, C[s.winner], 3);
    text("P" + (s.winner + 1) + "   /   VICTORY", 600, 350, 62, C[s.winner], 610);
  }
  g.restore();
}
export function launch(id) {
  mount((round) => {
    const game = arena(id, round);
    return {
      ...game,
      get finished() {
        return game.finished;
      },
      draw() {
        paint(game.s, ctx);
      },
    };
  });
}
