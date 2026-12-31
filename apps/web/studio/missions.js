import { mount } from "../games/rounds";
import { mission } from "./missions.mjs";
import {
  g,
  pen,
  rect,
  ring,
  disk,
  star,
  glow,
  poly,
  line,
  text,
  grad,
  local,
  bar,
  C,
  white,
  ink,
  scene,
  palette,
  gem,
} from "./art";
import { mix, clamp } from "./arena.mjs";
const PI = Math.PI;
const names = [
  ["←", "→", "↑", "↓"],
  ["←", "→", "↑", "↓"],
  [],
  [],
  [],
  [],
  [],
  ["←", "→", "↑", "↓"],
  ["", "◆ 1", "◆ 2", "◆ 3", "◆ 4"],
  [],
  ["Brake", "Cruise", "Boost", "Dive"],
  [],
  [],
  ["←", "→", "↑", "↓"],
  ["Hold", "Flip"],
  ["Buy", "Sell", "Water", "Rest"],
  ["Net 2", "Net 5", "Stock", "Rest"],
  ["Mine", "Cast", "Cool", "Smelt"],
  ["Plant", "Water", "Pick", "Feed"],
  ["Solar", "O₂", "Build", "Reuse"],
  ["A", "B", "C", "Freeze"],
  [],
  ["Repair", "Snipe", "Salvo", "Guard"],
  ["A", "B", "C", "Clear", "Load"],
  ["Load"],
  ["− ↖", "− ↑", "− ↗", "= ↖", "= ↑", "= ↗", "+ ↖", "+ ↑", "+ ↗"],
  ["10", "50", "100", "30"],
  [],
  ["Glide", "Burn", "←", "→"],
  ["←", "↑", "→"],
];
const kinds = [
  "snow",
  "space",
  "peak",
  "table",
  "city",
  "peak",
  "space",
  "table",
  "table",
  "peak",
  "city",
  "sea",
  "space",
  "city",
  "space",
  "peak",
  "sea",
  "city",
  "peak",
  "space",
  "snow",
  "city",
  "peak",
  "space",
  "snow",
  "snow",
  "peak",
  "table",
  "space",
  "peak",
];
function chip(x, y, v, c, w = 170) {
  rect(x - w / 2, y - 25, w, 50, "#061025eb", 11, c + "99", 2);
  text(v, x, y, 23, c, w - 13);
}
function bot(x, y, c, size = 1) {
  local(
    x,
    y,
    0,
    () => {
      disk(0, 28, 28, "#0006", 7);
      rect(-21, -7, 42, 33, c, 10, ink, 3);
      rect(-25, -27, 50, 37, white, 12, ink, 3);
      rect(-20, -22, 40, 24, ink, 10);
      for (const d of [-1, 1]) {
        disk(d * 9, -10, 4, c, 7);
        rect(d * 25 - 6, 5, 12, 16, c, 5, ink, 2);
      }
      line(white, 3, 0, -27, 0, -37);
      disk(0, -38, 5, c);
      glow(0, -38, 12, c);
    },
    size,
  );
}
function board(s, p, t) {
  let { i, n, board: b } = s,
    h = 583 / n;
  const left = 330,
    top = 59;
  const x = (j) => left + ((j % n) + 0.5) * h,
    y = (j) => top + (Math.floor(j / n) + 0.5) * h;
  rect(left - 16, top - 16, 615, 615, "#08172cef", 22, s.col + "b0", 3);
  if (i === 6) {
    let seq = b
      .map((a, j) => [a, j])
      .filter(([a]) => a)
      .sort((a, b) => a[0] - b[0]);
    line(C[0], 5, ...seq.flatMap(([, j]) => [x(j), y(j)]));
  }
  b.forEach((v, j) => {
    const X = x(j),
      Y = y(j),
      base =
        i === 8 ? C[v - 1] : i === 7 && v ? C[(v - 1) % 6] : i === 9 && v ? C[v === j + 1 ? 3 : 4] : s.col;
    const small = [0, 1, 2].includes(i) && v === 1 && i !== 2,
      filled = (i === 7 && v) || i === 8 || (i === 9 && v);
    g.save();
    g.translate(X, Y);
    if (i === 9 && v && s.before && p < 1) {
      const z = s.before.indexOf(v);
      g.translate((x(z) - X) * (1 - p), (y(z) - Y) * (1 - p));
    }
    if (i !== 6) {
      rect(-h * 0.46, -h * 0.44, h * 0.92, h * 0.91, ink, 10);
      rect(
        -h * 0.46,
        -h * 0.47,
        h * 0.92,
        h * 0.88,
        grad(
          -h * 0.48,
          h,
          small ? "#87a2ca" : filled ? base : base + "4d",
          small ? "#37426a" : filled ? base + "8a" : "#101b31",
        ),
        10,
        small || filled ? "#ffffff70" : base + "4a",
        2,
      );
      line("#ffffff36", 2, -h * 0.35, -h * 0.43, h * 0.35, -h * 0.43);
    }
    if (i <= 1) {
      if (i === 0 && v === 2) {
        glow(0, 0, 46, C[2]);
        gem(0, Math.sin(t * 3 + j) * 6, 29, C[2]);
      }
      if (i === 0 && v === 3) {
        ring(0, 0, 34, C[3], 4);
        ring(0, 0, 26, white, 3, t, t + 4);
        text("◎", 0, 0, 31);
      }
      if (i === 1 && s.docks.includes(j)) {
        ring(0, 0, 37, C[3], 5);
        star(0, 0, 26, C[3], 4);
      }
      if (i === 1 && v === 2) {
        const c = s.docks.includes(j) ? C[3] : C[2];
        rect(-32, -34, 64, 64, "#562833", 5, c, 5);
        line(c, 6, -27, -29, 27, 25);
        line(c, 6, 27, -29, -27, 25);
      }
      if (s.pos === j)
        bot(
          s.old == null ? 0 : (x(s.old) - X) * (1 - p),
          s.old == null ? 0 : (y(s.old) - Y) * (1 - p),
          C[0],
          1,
        );
    } else if (i === 2) {
      if (v) {
        let a = ((v === 1 ? -1 : 1) * PI) / 4;
        local(0, 0, a - (s.last == j ? (Math.sign(a) * (1 - p) * PI) / 2 : 0), () => {
          rect(-45, -8, 90, 16, C[0], 6);
          rect(-45, -6, 90, 5, white);
        });
      }
      if (j === 5) star(0, 0, 36, C[2], 6);
    } else if (i === 3) {
      const c = C[v];
      glow(0, 0, h * 0.4, c, 0.25);
      if (v === 1) gem(0, 0, 31, c);
      else if (v === 2) {
        disk(0, 0, 29, c);
        ring(0, 0, 21, white, 4);
        disk(-8, -9, 6, white);
      } else star(0, 0, 35, c, 6, 0.6);
    } else if (i === 4) {
      for (let a = 0; a < 12; a++) local(0, 0, (a * PI) / 6, () => rect(-9, -73, 18, 25, base, 4));
      disk(0, 0, 64, ink);
      ring(0, 0, 57, v ? C[5] : C[3], 8);
      local(0, 0, v * PI * 0.5, () => poly(white, -12, 15, 0, -45, 12, 15));
      gem(0, 0, 12, C[2]);
    } else if (i === 5) {
      disk(0, 0, 38, "#030617", 28);
      if (v) {
        for (let a = 0; a < 7; a++) local(0, 0, (a * PI) / 3.5, () => disk(0, -18, 11, "#ff90c9", 23));
        disk(0, 0, 12, C[2]);
      }
    } else if (i === 6) {
      glow(0, 0, v ? 35 : 54, v ? C[0] : C[4]);
      star(0, 0, 26, v ? C[0] : white, 5);
      if (s.pos === j) {
        ring(0, 0, 44, C[2], 3, t, t + 5);
        text("♞", 0, -4, 70, C[2]);
      }
    } else if (i === 8) {
      text(v, 0, -3, 29, ink);
    } else if (v) text(i === 7 ? 2 ** v : v, 0, -6, 53, ink);
    if ([2, 3, 4, 5, 6, 9].includes(i)) {
      const selected = s.selected === j;
      if (selected || s.legal?.has(j))
        rect(
          -h * 0.46,
          -h * 0.47,
          h * 0.92,
          h * 0.9,
          "#ffffff09",
          11,
          selected ? C[2] : white,
          selected ? 6 : 2,
        );
      rect(-h * 0.44, h * 0.14, 35, 25, ink, 6);
      text(j, -h * 0.44 + 17, h * 0.14 + 12, 18, white);
    }
    g.restore();
  });
  if (i === 2) {
    const a = s.beam.flatMap((j) => [x(j), y(j)]);
    line(C[2] + "77", 14, 303, y(12), ...a);
    line(white, 4, 303, y(12), ...a);
  }
  if (s.trail && p < 1 && i !== 0 && i !== 1)
    for (const j of s.trail) {
      g.save();
      g.globalAlpha = 1 - p;
      ring(x(j), y(j), 12 + p * h * 0.6, white, 5);
      g.restore();
    }
  for (let side of [0, 1]) {
    const X = side ? 1067 : 147;
    const symbol = ["❄", "▣", "✧", "◆", "⚙", "✿", "♞", "◇", "◈", "▦"][i];
    glow(X, 318, 139, s.col, 0.44);
    ring(X, 318, 87, s.col + "78", 2);
    ring(X, 318, 98, s.col, 4, t, t + 1.4);
    text(side ? (i === 7 ? 2 ** s.value : s.value) : symbol, X, 318, side ? 56 : 83, white, 150);
    chip(X, 471, side ? (i === 5 ? "→ 1" : i === 7 ? "/ 128" : "/ " + s.target) : s.action, s.col, 192);
  }
}
function arcade(s, p, t) {
  const { i, col: c, turn } = s;
  if (i === 13) {
    const x = (j) => 195 + (j % 9) * 98,
      y = (j) => 64 + Math.floor(j / 9) * 82;
    rect(135, 22, 899, 658, "#03081bd9", 26, c);
    for (let j = 0; j < 72; j++) {
      disk(x(j), y(j), 4, c + "70");
    }
    for (const a of s.fire) {
      glow(x(a), y(a), 55, C[5]);
      star(x(a), y(a), 29, C[1], 10);
    }
    s.tail.forEach((a, j) => {
      let old = s.previous?.[j] ?? a,
        X = mix(x(old), x(a), p),
        Y = mix(y(old), y(a), p);
      disk(X, Y, 29, C[2]);
      disk(X, Y, 24, j ? C[1] : C[5]);
      if (!j) {
        for (const d of [-1, 1]) disk(X + d * 12, Y - 5, 6, white);
      } else star(X, Y, 15, white);
    });
    gem(x(s.food), y(s.food) + 5 * Math.sin(t * 4), 30, C[3]);
    glow(x(s.food), y(s.food), 45, C[3]);
    return;
  }
  if (i === 10) {
    const prev = s.route[turn - 1];
    const scroll = prev ? prev.gap * 39 + prev.len * 39 + 63 : 0;
    let offset = 164 - scroll * p;
    for (let j = 0; j < 5; j++) {
      const a = s.route[turn + j - (prev ? 1 : 0)] || s.route[0];
      const w = a.len * 39 + 63,
        top = 481 + ((turn + j - (prev ? 1 : 0)) % 2) * 29;
      if (j === 0) offset -= w;
      else offset += a.gap * 39;
      rect(offset, top, w, 260, grad(top, 220, "#413362", ink), 8);
      rect(offset, top, w, 10, c);
      for (let x = offset + 14; x < offset + w - 20; x += 26)
        for (let y = top + 30; y < 700; y += 33) rect(x, y, 13, 19, (x + y) % 7 ? c + "55" : C[2]);
      if (j)
        chip(
          offset + w / 2,
          top - 78,
          j === 1 ? "↔ " + a.gap + " – " + (a.gap + a.len) : a.gap + " – " + (a.gap + a.len),
          C[2],
          126,
        );
      offset += w;
    }
    bot(
      158 - Math.sin(p * PI) * 28,
      419 + 29 * mix((turn + 1) % 2, turn % 2, p) - Math.sin(p * PI) * (s.hit ? 89 : 237),
      c,
      1.8,
    );
    chip(222, 192, "V   " + s.v, c);
    chip(604, 192, "→ " + (s.v + 2), white);
    chip(969, 192, "↘ " + (s.v + 1), C[2]);
  } else if (i === 14) {
    for (const Y of [201, 505]) {
      line(ink, 32, 0, Y, 1200, Y);
      line(C[0], 6, 0, Y, 1200, Y);
    }
    for (let j = 0; j < 5; j++) {
      const a = s.route[turn + j];
      if (!a) continue;
      const X = 384 + j * 199 + (1 - p) * 199;
      if (a.danger !== 2) {
        let Y = a.danger ? 489 : 216;
        for (let h = -2; h <= 2; h++)
          poly(C[1], X + h * 18 - 13, Y, X + h * 18 + 13, Y, X + h * 18, Y + (a.danger ? -1 : 1) * 94);
        glow(X, Y, 98, C[1]);
      }
      if (a.power) gem(X, 350, 29, C[2]);
    }
    local(170, 257 + 193 * mix(s.old ?? 0, s.rails, p), p < 1 ? p * PI : 0, () => {
      rect(-99, -42, 195, 84, white, 17);
      rect(-87, -32, 172, 44, ink, 10);
      for (let j = -3; j <= 3; j++) rect(j * 23 - 6, -27, 15, 29, c, 3);
      rect(-93, 23, 181, 7, c);
    });
  } else {
    rect(0, 0, 1200, 700, i === 11 ? "#003768cc" : "#0a0c2288");
    for (let lane = 0; lane < 5; lane++) {
      let y = 124 + lane * 114;
      line("#eeeeff3a", 2, 33, y, 1167, y);
      text(lane, 65, y - 21, 22, c);
    }
    for (let j = 0; j < 6; j++) {
      const a = s.route[turn + j];
      if (!a) continue;
      let x = 343 + j * 161 + 161 * (1 - p),
        y = 124 + a.wall * 114;
      local(x, y, Math.sin(t + j) * 0.31, () => {
        star(0, 0, 46, "#382c50", 8, 0.8);
        star(0, 0, 37, "#a17269", 8, 0.8);
        disk(-11, -10, 12, "#524056");
        disk(9, 10, 8, "#554469");
      });
      gem(x, 124 + a.loot * 114, 28, i === 11 ? C[0] : C[2]);
      if (i === 11) text(["↑", "•", "↓"][a.drift + 1], x, 50, 36, white);
    }
    let y = 124 + 114 * mix(s.old ?? s.y, s.y, p);
    glow(180, y, 91, C[0]);
    if (i === 11) {
      disk(177, y, 79, C[2], 44);
      rect(151, y - 62, 48, 24, C[2], 6);
      for (let j = 0; j < 3; j++) {
        disk(135 + j * 43, y, 18, ink);
        disk(135 + j * 43, y, 13, c);
      }
    } else {
      poly(white, 110, y - 64, 258, y, 110, y + 64, 146, y);
      poly(c, 132, y - 42, 229, y, 132, y + 42, 173, y);
      disk(179, y, 25, ink, 12);
    }
  }
  if (s.hit && p < 1) glow(167, 352, 286, C[1], 1 - p);
}
function business(s, p, t) {
  const k = s.i - 15,
    c = s.col;
  if (k === 0 || k === 2 || k === 3 || k === 4)
    rect(0, 462, 1200, 260, grad(462, 245, ["#fab171", ink, "#463245", "#5e925d", "#4a5177"][k], ink));
  if (k === 0) {
    for (let j = 0; j < 4; j++) {
      let x = 206 + j * 255,
        y = 422;
      rect(x - 81, y - 87, 162, 124, "#d47a5c", 8);
      poly(C[j], x - 122, y - 79, x, y - 189, x + 122, y - 79);
      rect(x - 27, y - 66, 54, 103, ink, 22);
      rect(x - 97, y - 19, 192, 19, C[2], 5);
      gem(x, y - 61, 22, C[j]);
      chip(x, 533, "♦ " + (s.forecast[s.turn + j] ?? "—"), C[2], 126);
    }
    bot(111, 442, C[2], 1.42);
  } else if (k === 1) {
    rect(0, 193, 1200, 560, grad(193, 520, "#2696ad", "#104677", "#050a2f"));
    for (let j = 0; j < 25; j++) poly("#eaffff0f", j * 55, 197, j * 55 + 36, 197, j * 55 - 189, 700);
    for (let j = 0; j < s.hp; j++)
      local(158 + ((207 * j + t * 25) % 855), 276 + ((j * 83) % 287) + 17 * Math.sin(j + t), 0, () => {
        poly(C[2], -18, 0, -51, -21, -51, 19);
        disk(0, 0, 33, C[j % 5], 16);
        disk(18, -5, 4, ink);
      });
    chip(600, 189, "+ " + s.forecast.slice(s.turn, s.turn + 4).join("     + "), white, 438);
  } else if (k === 2) {
    for (let j = 0; j < 3; j++) {
      let x = 328 + j * 272;
      rect(x - 54, 123 + j * 26, 106, 309, ink, 15, c);
      for (let h = 0; h < 6; h++) rect(x - 53, 145 + j * 26 + 32 * h, 107, 13, "#414059");
      rect(x - 126, 303, 252, 201, "#454450", 23, ink, 7);
      rect(x - 88, 355, 176, 112, ink, 18);
      for (let h = 0; h < 11; h++)
        poly(
          h % 2 ? C[5] : C[2],
          x - 77 + h * 12,
          455,
          x - 42 + h * 11,
          455,
          x - 53 + h * 11,
          388 + Math.sin(t * 5 + h) * 30,
        );
      glow(x, 413, 114, C[5], 0.8);
    }
  } else if (k === 3) {
    for (let j = 0; j < s.stock; j++) {
      const x = 157 + j * 124,
        y = 445 + Math.cos(j * 4) * 28;
      rect(x - 11, y - 76, 22, 119, "#512337");
      disk(x, y - 97, 71, "#247466");
      disk(x, y - 134, 47, "#75c966");
      for (let h = 0; h < 5; h++) disk(x + Math.cos(h * 4) * 42, y - 101 + Math.sin(h * 4) * 32, 14, C[5]);
    }
    chip(1000, 180, "+ " + s.bonus, C[2], 156);
    chip(
      600,
      180,
      s.forecast
        .slice(s.turn, s.turn + 4)
        .map((v) => (v ? "☂" : "☀"))
        .join("      "),
      white,
      391,
    );
  } else {
    for (let j = 0; j < 4; j++) {
      let x = 230 + j * 246;
      let lit = j < s.value;
      disk(x, 427, 109, lit ? c + "aa" : "#233252bf");
      ring(x, 427, 109, lit ? c : white, 5);
      rect(x - 121, 426, 242, 84, "#242f56", 5, white);
      for (let h = 0; h < 6; h++) rect(x - 100 + h * 36, 448, 21, 32, lit ? C[2] : ink);
      if (lit) glow(x, 404, 157, c, 0.47);
    }
    bot(476, 426, C[2], 1.28);
  }
  const resources = [
    ["H₂O", "SPICE", "◆"],
    ["FISH", "MIN", "NET"],
    ["COOL", "ORE", "ALLOY"],
    ["H₂O", "TREES", "FRUIT"],
    ["O₂", "POWER", "HAB"],
  ][k];
  for (let j = 0; j < 3; j++) {
    const x = 278 + j * 322;
    rect(x - 145, 29, 290, 86, "#050e22df", 13, c + "88");
    text(resources[j], x - 68, 68, 22, c, 119);
    text([s.hp, k === 1 ? 4 : s.stock, s.value][j], x + 63, 67, 39, white);
  }
  s.log.forEach((a, j) => chip(249 + j * 238, 620, a, j == s.last ? white : c, 211));
  if (p < 1) glow(249 + Number(s.last) * 238, 620, 96, c, 1 - p);
}
function defense(s, p, t) {
  const { i, col: c } = s;
  rect(0, 0, 1200, 700, "#080d2591");
  if (i === 22) {
    line(ink, 68, 0, 396, 1200, 396);
    line(C[2], 4, 0, 366, 1200, 366);
    line(C[2], 4, 0, 424, 1200, 424);
    let x = 199 + Math.sin(p * PI) * 80;
    rect(x - 86, 304, 178, 75, c, 10, ink, 4);
    rect(x + 39, 271, 64, 72, white, 9);
    rect(x + 44, 278, 54, 34, ink);
    for (let j = 0; j < 4; j++) {
      disk(x - 64 + j * 41, 391, 25, ink);
      ring(x - 64 + j * 41, 391, 16, c, 4);
    }
  } else {
    for (let j = 0; j < 3; j++) {
      const Y = 177 + j * 171;
      rect(78, Y - 69, 1042, 139, "#08152b84", 23, c + "50");
      text(String.fromCharCode(65 + j), 51, Y, 24);
      if (i === 23) {
        glow(1047, Y, 84, C[1]);
        star(1047, Y, 64, C[1], 9, 0.73);
        disk(1047, Y, 38, ink);
        text(s.nests[j], 1047, Y, 31);
      }
      if (i === 20)
        for (let h = 0; h < s.posts[j]; h++) {
          let X = 162 + h * 37;
          poly(c, X - 21, Y + 37, X, Y - 50, X + 29, Y + 37);
          gem(X, Y, 18, white);
        }
    }
    bot(141, 367, c, 1.52);
  }
  const xy = (a) => [
    253 + Math.min(6, a.dist) * 124,
    i === 22 ? 357 : 177 + 171 * a.lane + ((a.key % 3) - 1) * 33,
  ];
  for (const a of s.foes) {
    let [x, y] = xy(a);
    const old = s.before?.find((b) => b.key === a.key);
    if (old) x = mix(xy(old)[0], x, p);
    const color = C[a.key % 2 ? 1 : 5];
    local(x, y, 0, () => {
      if (i === 20 || i === 23) {
        star(0, 0, 42, color, 7, 0.68);
        disk(0, 0, 24, ink);
      } else if (i === 21) {
        poly(color, -48, 0, 26, -20, 45, -8, 45, 8, 26, 20);
        glow(43, 0, 40, C[2]);
      } else {
        poly(color, -38, 0, 29, -37, 11, 0, 29, 37);
        disk(0, 0, 22, ink);
      }
      text(i === 21 || i === 24 ? a.key : a.hp, 0, 0, 20, white);
      if (i === 24) text("‹".repeat(a.speed), 0, 34, 24, C[2]);
    });
  }
  if (p < 1)
    for (const a of s.blast) {
      const [x, y] = xy(a);
      if (p < 0.55) line(C[2], 6, 152, 353, mix(152, x, p / 0.55), mix(353, y, p / 0.55));
      else {
        star(x, y, 85 * (1 - p), C[2], 10);
        glow(x, y, 106, C[5]);
      }
    }
  if (i >= 23) chip(600, 629, "▰ ".repeat(s.ammo) || "↻", C[2]);
}
function track(s, p, t) {
  const c = s.col,
    k = s.i - 25;
  if (k === 0 || k === 2) {
    rect(0, 67, 1200, 441, grad(68, 442, k ? "#452651" : "#e7f6ff", k ? "#162454" : "#81bde0"), 12, white, 5);
    g.save();
    g.scale(1.37, 1);
    for (let i = 0; i < 10; i++) line("#ffffff4d", 2, 0, 144 + 34 * i, 876, 144 + 34 * i);
    if (!k) {
      for (let j = 0; j < 4; j++) disk(640, 270, [122, 76, 36, 9][j], [C[0], white, C[1], white][j]);
      for (const [i, a] of s.rock.entries()) {
        const h = s.oldRock[i],
          u =
            i === s.rock.length - 1
              ? s.track[Math.floor(p * (s.track.length - 1))]
              : [mix(h.x, a.x, p), mix(h.y, a.y, p)];
        disk(...u, 20, ink);
        disk(...u, 16, C[2]);
        rect(u[0] - 12, u[1] - 3, 24, 6, ink, 3);
      }
      text("WIND " + s.wind, 133, 411, 23, ink);
    } else {
      for (const a of p < 0.7 && s.oldPins ? s.oldPins : s.pins)
        if (a.alive) {
          disk(a.x, a.y, 16, white, 20);
          ring(a.x, a.y, 11, C[1], 5);
        }
      let q = s.turn ? p : 0;
      disk(43 + 750 * q, 270 + ((s.path ?? 4) - 4) * 23 * q, 27, c);
      disk(35 + 750 * q, 260 + ((s.path ?? 4) - 4) * 23 * q, 5, ink);
    }
    g.restore();
    for (let j = 0; j < 9; j++)
      chip(151 + j * 112, 595, k ? j : names[s.i][j], s.last == j ? C[2] : white, 93);
  } else if (k === 1) {
    rect(0, 453, 1200, 247, grad(453, 240, "#89ce63", "#244965"));
    let h = p < 1 ? s.dist : [160, 220, 290][s.value] || 290;
    let X = (a) => 103 + (a * 946) / h;
    disk(X(h - 40), 474, 54, "#47c8e6", 18);
    disk(X(h - 60), 494, 46, "#f7d187", 16);
    line(white, 5, 1049, 274, 1049, 469);
    poly(C[1], 1049, 274, 1142, 301, 1049, 334);
    disk(1049, 469, 32, ink, 8);
    let x = X(p < 1 ? mix(s.oldX, s.endX, p) : s.x);
    disk(x, 451 - Math.sin(PI * p) * 194, 17, white);
    chip(600, 145, "⛳   " + (h - s.x) + " m", C[2]);
  } else if (k === 3) {
    const x = 600 + mix(s.oldX ?? s.x, s.x, p) * 28,
      y = 551 - Math.max(0, mix(s.oldY ?? 42, s.y, p)) * 10;
    rect(0, 612, 1200, 95, ink);
    rect(492, 599, 216, 15, C[3], 7);
    for (const d of [-1, 1]) {
      line(C[3], 3, 600 + 108 * d, 534, 600 + 108 * d, 599);
      glow(600 + 108 * d, 537, 33, C[3]);
    }
    bot(x, y, c, 1.4);
    if (s.last > 0) poly(C[5], x - 18, y + 34, x + 18, y + 34, x, y + 58 + Math.sin(t * 7) * 13);
    chip(197, 156, "▼  " + s.v, c);
    chip(984, 156, "WIND " + s.wind, white);
  } else {
    for (let j = 0; j < 4; j++)
      for (let d = 0; d < 3; d++) {
        const room = s.rooms[s.turn + j]?.[d];
        if (!room) continue;
        let X = 300 + d * 298,
          Y = 582 - j * 146;
        const tone = { key: C[2], guard: C[1], trap: C[5], potion: C[3], armor: C[0] }[room];
        rect(X - 122, Y - 55, 244, 108, ink, 18, tone, 3);
        glow(X - 72, Y, 39, tone);
        gem(X - 72, Y, 24, tone);
        text(room.toUpperCase(), X + 29, Y, 21, tone);
      }
    chip(600, 41, "◇ " + s.armor, white);
  }
}
export function create(id) {
  const m = mission(id),
    { s } = m;
  s.col = palette(s.i + 18)[2];
  const layer = scene(s.i + 18, kinds[s.i]);
  return {
    title: s.def.name,
    english: s.def.en,
    accent: s.col,
    goal: s.def.goal,
    rules: s.def.goal + s.rules,
    limit: s.limit,
    stats: () => [
      s.i < 10 ? "↻" : "HP",
      s.hp,
      s.max,
      "◆ / " + (s.i === 7 ? 128 : s.target),
      s.i === 7 ? 2 ** s.value : s.value,
    ],
    state: m.state,
    choices: m.choices,
    pick(u, v) {
      const x = u * 1200,
        y = v * 700,
        choices = m.choices();
      if (s.i < 10) {
        const r = Math.floor(((y - 59) * s.n) / 583),
          c = Math.floor(((x - 330) * s.n) / 583);
        if (r < 0 || c < 0 || r >= s.n || c >= s.n) return;
        const j = r * s.n + c;
        if (s.i === 5) {
          const action = choices.find((a) => a.from == s.selected && a.to == j);
          s.selected = !action && choices.some((a) => a.from == j) ? j : null;
          return action;
        }
        if ([0, 1, 7].includes(s.i)) {
          const pos = s.pos ?? Math.floor(s.n / 2) * s.n + Math.floor(s.n / 2);
          const dx = c - (pos % s.n),
            dy = r - Math.floor(pos / s.n);
          return choices.find(
            (a) => a.id == (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 0) : dy > 0 ? 3 : 2),
          );
        }
        return choices.find((a) => a.id == m.pick(j));
      }
      if (s.i === 21 || s.i === 24) {
        const enemy = s.foes.find(
          (a) =>
            Math.hypot(x - 253 - Math.min(6, a.dist) * 124, y - 177 - 171 * a.lane - ((a.key % 3) - 1) * 33) <
            51,
        );
        return choices.find((a) => a.id == enemy?.key);
      }
      if (s.i === 11 || s.i === 12)
        return choices.find((a) => a.id == clamp(Math.round((y - 124) / 114), 0, 4));
      if (s.i === 29) return choices.find((a) => a.id == clamp(Math.round((x - 300) / 298), 0, 2));
      if (s.i >= 15 && s.i <= 19)
        return choices.find((a) => a.id == clamp(Math.round((x - 249) / 238), 0, 3));
      if (s.i === 14) return choices.find((a) => a.id == Number((y < 350 ? 0 : 1) !== s.rails));
    },
    label: (a) => (s.i === 5 ? a.from + " → " + a.to : (names[s.i][a.id] ?? "#" + a.id)),
    play: (a) => {
      s.selected = null;
      return m.play(a);
    },
    won: () => s.won,
    score: () =>
      Math.round(100 * (s.i === 5 ? 10 - s.value : s.value) + (s.won ? (s.limit - s.turn) * 25 : 0)),
    draw(ctx, t, p) {
      if (s.i < 10 && s.legalAt !== s.turn) {
        s.legalAt = s.turn;
        s.legal = new Set(m.choices().map((a) => +(a.id ?? a.from)));
      }
      pen(ctx);
      ctx.save();
      ctx.scale(0.7, 0.78);
      ctx.drawImage(layer, 0, 0);
      for (let j = 0; j < 36; j++)
        disk((t * 14 + 147 * j) % 1200, (623 - ((t * 21) % 623) + 184 * j) % 700, 1 + (j % 3), "#fff8");
      (s.i < 10 ? board : s.i < 15 ? arcade : s.i < 20 ? business : s.i < 25 ? defense : track)(s, p, t);
      ctx.restore();
    },
  };
}
export function launch(id) {
  mount(() => create(id));
}
