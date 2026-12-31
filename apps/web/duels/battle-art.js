import {display} from "../lib/frame-language";
import { ctx as g } from "./runtime";
export const stage = document.querySelector("#stage");
export const ink = "#071322";
export function rect(x, y, w, h, c) {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}
export function oval(x, y, w, h, c) {
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  g.fillStyle = c;
  g.fill();
}
export function poly(c, ...pts) {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillStyle = c;
  g.fill();
}
export function line(c, w, ...pts) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
}
export function text(message, x, y, size, c, align = "center", italic = "") {
  g.font = italic + " 900 " + size + "px Arial, Microsoft YaHei, sans-serif";
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = c;
  g.fillText(display(message), x, y, Math.max(95, g.measureText(message).width*1.4));
}
export function meter(x, y, w, h, f, c, reverse = false) {
  rect(x - 2, y - 2, w + 4, h + 4, ink);
  rect(x, y, w, h, "#223249");
  const fill = w * Math.max(0, Math.min(1, f));
  rect(reverse ? x + w - fill : x, y, fill, h, c);
  rect(x, y, w, 1, "#ffffff66");
}
export function burst(x, y, r, t, c) {
  g.save();
  g.translate(x, y);
  g.globalAlpha = Math.min(1, t * 2);
  for (let i = 0; i < 12; i++) {
    const d = (1.3 - t) * (1 + (i % 4) * 0.22) * r;
    g.rotate(2.42);
    poly(i % 2 ? c : "#fff9b3", d, 0, d - r * 0.44, -2, d - r * 0.47, 2);
  }
  g.restore();
}
