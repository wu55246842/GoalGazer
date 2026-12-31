// Canvas primitives shared by both sandboxes. Static scenery is painted once.
export let g;
export const C = ["#50eaff", "#ff508d", "#ffdc80", "#72ffd7", "#af97ff", "#ff8754"],
  ink = "#081022",
  white = "#fff7e4";
export const pen = (context) => (g = context);
export function rect(x, y, w, h, c, r = 0, edge = null, lw = 1) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = c;
  g.fill();
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = lw;
    g.stroke();
  }
}
export function disk(x, y, r, c, ry = r) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, r), Math.max(0.01, ry), 0, 0, Math.PI * 2);
  g.fill();
}
export function ring(x, y, r, c, w = 2, start = 0, end = 6.29) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, start, end);
  g.stroke();
}
export function line(c, w, ...a) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
  g.stroke();
}
export function poly(c, ...a) {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
  g.fill();
}
export function text(str, x, y, size, c = white, max = 460, align = "center") {
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = c;
  g.font = "900 " + size + 'px "Trebuchet MS",system-ui,sans-serif';
  g.fillText(str, x, y, max);
}
export function local(x, y, rot, fn, scale = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);
  fn();
  g.restore();
}
export function grad(y, h, ...cs) {
  let l = g.createLinearGradient(0, y, 0, y + h);
  cs.forEach((c, i) => l.addColorStop(i / (cs.length - 1), c));
  return l;
}
export function glow(x, y, r, c, a = 0.7) {
  g.save();
  g.globalAlpha *= a;
  g.globalCompositeOperation = "lighter";
  let l = g.createRadialGradient(x, y, 0, x, y, r);
  l.addColorStop(0, c);
  l.addColorStop(1, c + "00");
  disk(x, y, r, l);
  g.restore();
}
export function star(x, y, r, color, n = 4, f = 0.35) {
  let a = [];
  for (let j = 0; j < 2 * n; j++) {
    let b = (Math.PI * j) / n,
      r0 = j % 2 === 0 ? r : f * r;
    a.push(x + Math.sin(b) * r0, y + Math.cos(b) * r0);
  }
  poly(color, ...a);
}
export function gem(x, y, r, c) {
  disk(x, y + 4, r * 1.1, "#010a2499", r * 0.9);
  poly(c, x, y - r, x + r, y, x, y + r, x - r, y);
  poly("#fff9", x - r, y, x, y - r, x - r * 0.25, y);
  poly("#020c3466", x - r, y, x + r, y, x, y + r);
  poly("#fff6", x + r, y, x - r * 0.25, y, x, y + r);
  star(x - r * 0.35, y - r * 0.42, r * 0.27, white);
}
export function bar(x, y, w, h, f, c) {
  rect(x, y, w, h, "#010918", h * 0.35, "#cedfff33");
  if (f > 0) {
    const d = Math.max(2, (w - 4) * Math.min(f, 1));
    rect(x + 2, y + 2, d, h - 4, c, h * 0.25);
    rect(x + 2, y + 2, d, (h - 4) / 3, "#fff7", 2);
  }
}
const palettes = [
  ["#211745", "#ef485c", "#ffbe79", "#5b2944"],
  ["#162a52", "#ff8d6c", "#ffe7b9", "#264664"],
  ["#07102c", "#1850a9", "#70faff", "#142951"],
  ["#230f32", "#be323c", "#ff9a39", "#591933"],
  ["#221650", "#713fc4", "#ff9fe6", "#362363"],
  ["#092749", "#068593", "#afffde", "#0a3452"],
  ["#312023", "#c17747", "#ffe9a9", "#613430"],
  ["#002037", "#2d715d", "#cdf27c", "#173b38"],
  ["#102743", "#5986ae", "#ffe8ce", "#365279"],
  ["#120e33", "#9c347f", "#ff776e", "#462746"],
];
export const palette = (i) => palettes[(i * 7 + 10) % 10];
export function scene(seed, kind = "peak") {
  const layer = document.createElement("canvas");
  layer.width = 1200;
  layer.height = 700;
  const old = g;
  pen(layer.getContext("2d"));
  let w = seed * 31 + 571;
  const rnd = () => {
    w = (w * 16807) % 2147483647;
    return w / 2147483647;
  };
  const [a, b, c, d] = palette(seed),
    sx = 217 + rnd() * 770,
    sy = 150 + rnd() * 155;
  rect(0, 0, 1200, 700, grad(0, 630, a, b, c, d));
  for (let i = 0; i < 200; i++) disk(rnd() * 1200, rnd() * 360, rnd() * 1.7, "#fff8");
  glow(sx, sy, 252, c, 0.65);
  disk(sx, sy, 92, grad(sy - 92, 195, "#fffce3", c));
  for (let n of [104, 145, 216]) ring(sx, sy, n, c + "45", 1);
  for (let j = 0; j < 39; j++) {
    let x = rnd() * 1200,
      y = rnd() * 305 + 65;
    for (let l = 0; l < 6; l++)
      disk(x + l * 19, y + Math.sin(l) * 4, 20 + rnd() * 58, "#ffe6bf14", 2 + rnd() * 6);
  }
  for (let p = 0; p < 4; p++) {
    const base = 395 + p * 74;
    for (let i = -185; i < 1360; ) {
      let h = 60 + rnd() * (p === 0 ? 136 : 233),
        x = i,
        y = base - h;
      if (kind === "city" || kind === "dock") {
        let width = 24 + Math.floor(rnd() * 65);
        let tint = [d + "6c", d, d, ink][p];
        rect(x, y, width, h + 320, tint);
        rect(x, y, width, 3, c + "70");
        if (rnd() < 0.4) {
          rect(x + 8, y - 18, width * 0.5, 19, tint);
          line(tint, 3, x + 16, y - 58, x + 16, y);
          disk(x + 16, y - 58, 3, C[1]);
          glow(x + 16, y - 58, 12, C[1]);
        }
        for (let j = 5; j < width - 7; j += 11)
          for (let k = 9; k < h; k += 14)
            if (rnd() < 0.53) rect(x + j, y + k, 6, 3, rnd() < 0.35 ? c + "bd" : b);
        if (rnd() < 0.3) rect(x + width - 7, y + 6, 3, h, b);
        i += width + 2;
      } else {
        let width = 110 + rnd() * 210;
        let tint = [d + "66", d + "ae", d, ink][p];
        poly(
          tint,
          x - width,
          base + 170,
          x - width * 0.51,
          y + h * 0.55,
          x - width * 0.33,
          y + h * 0.45,
          x,
          y,
          x + width * 0.31,
          y + h * 0.32,
          x + width * 0.42,
          y + h * 0.3,
          x + width,
          base + 190,
        );
        poly(
          "#03082342",
          x,
          y,
          x + width * 0.31,
          y + h * 0.32,
          x + width * 0.42,
          y + h * 0.3,
          x + width,
          base + 190,
          x + width * 0.12,
          base + 145,
          x + width * 0.1,
          y + h * 0.41,
        );
        if (p < 2 || kind === "snow")
          poly(
            "#fffbdd83",
            x,
            y,
            x - width * 0.27,
            y + h * 0.37,
            x - width * 0.11,
            y + h * 0.23,
            x - width * 0.054,
            y + h * 0.28,
            x,
            y + h * 0.11,
            x + width * 0.12,
            y + h * 0.18,
          );
        if (p === 3)
          for (let j = 0; j < 25; j++) {
            const X = x - 90 + j * 8,
              Y = y + Math.abs(j - 12) * 5,
              l = 13 + rnd() * 36;
            for (let k = 0; k < 3; k++)
              poly(ink, X - l * 0.25, Y + k * 12, X, Y - l + k * 12, X + l * 0.25, Y + k * 12);
          }
        i += width * 0.71;
      }
    }
    rect(0, base - 100, 1200, 225, grad(base - 100, 225, b + "00", b + "36"));
  }
  if (kind === "sea" || kind === "dock" || kind === "snow") {
    rect(0, 393, 1200, 320, grad(393, 320, kind === "snow" ? "#d0eeff" : "#276c87", d, ink));
    for (let i = 0; i < 830; i++) {
      const x = rnd() * 1215,
        y = 394 + rnd() * 316;
      rect(x, y, rnd() * 48, 1 + rnd() * 3, Math.abs(x - sx) < rnd() * 154 ? c + "a1" : "#d7ffff25");
    }
  }
  if (kind === "space" || kind === "table") {
    rect(0, 0, 1200, 700, grad(0, 700, a, "#040c23", a));
    for (let j = 0; j < 29; j++) glow(rnd() * 1200, rnd() * 700, rnd() * 209 + 105, b, 0.13);
    for (let j = 0; j < 450; j++) {
      let x = rnd() * 1200,
        y = rnd() * 700;
      disk(x, y, rnd() * 1.45, "#fff9");
      if (j % 36 === 0) star(x, y, 8, c);
    }
    if (kind === "space") {
      glow(160, 450, 330, b, 0.5);
      disk(57, 502, 238, grad(275, 379, c, d, a, ink));
      for (let r = 240; r < 300; r += 18) ring(57, 502, r, c + "28");
    } else {
      for (let j = 0; j < 9; j++) ring(600, 350, 133 + j * 37, c + "20", j === 4 ? 7 : 1);
      for (let j = 0; j < 72; j++)
        local(600, 350, (j * Math.PI) / 36, () => line(c + "60", 2, 0, 280, 0, j % 6 ? 301 : 324));
    }
  }
  rect(0, 0, 1200, 700, grad(0, 700, "#010616b5", "#07071900", "#05071b12", "#020317ac"));
  pen(old);
  return layer;
}
export function sparks(s) {
  for (const e of s.fx) {
    const a = (s.t - e.t) / 49;
    g.save();
    g.globalAlpha = Math.max(0, 1 - a);
    glow(e.x, e.y, 100 * e.size, e.color, 0.75);
    ring(e.x, e.y, Math.max(0.2, Math.sqrt(a) * 80 * e.size), e.color, 5 * (1 - a));
    for (let i = 0; i < 15; i++) {
      const v = i * 2.4 + e.t,
        d = (37 + 12 * (i % 8)) * e.size,
        r = d * Math.sqrt(a);
      const x = e.x + Math.cos(v) * r,
        y = e.y + Math.sin(v) * r + a * a * 68;
      line(i % 2 ? white : e.color, 3, x, y, x - Math.cos(v) * 17, y - Math.sin(v) * 17);
    }
    if (e.msg) {
      text(e.msg, e.x + 2, e.y - 43 - 78 * a, 29, ink);
      text(e.msg, e.x, e.y - 46 - 78 * a, 29, white);
    }
    g.restore();
  }
}
