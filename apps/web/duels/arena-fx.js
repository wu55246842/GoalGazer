import {display} from "../lib/frame-language";
import { ctx } from "./runtime";
export const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

export function ring(x, y, r, color, width = 2, start = 0, end = Math.PI * 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, start, end);
  ctx.stroke();
}
export function label(text, x, y, color, size = 18) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 " + size + "px system-ui, sans-serif";
  ctx.fillStyle = color;
  ctx.fillText(display(text), x, y, Math.max(110,ctx.measureText(text).width*1.45));
  ctx.restore();
}
export function flare(x, y, r, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color + "c0");
  gradient.addColorStop(1, color + "00");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
