import { ctx as g, colors } from "./runtime";
import { flare, ring, clamp } from "./arena-fx";
import { ink, poly, line, oval } from "./battle-art";

// A two-bone chain connects the hip to the planted foot or the shoulder
// to the guard. Constrain target reach so long strikes never stretch joints.
function chain(a, goal, len, side) {
  let dx = goal[0] - a[0],
    dy = goal[1] - a[1];
  const size = Math.max(0.1, Math.hypot(dx, dy)),
    d = Math.min(2 * len - 0.1, size);
  dx /= size;
  dy /= size;
  const h = side * Math.sqrt(len * len - d * d * 0.25);
  return [a, [a[0] + dx * d * 0.5 + dy * h, a[1] + dy * d * 0.5 - dx * h], [a[0] + dx * d, a[1] + dy * d]];
}

function bone(a, b, width, end, tint, accent) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  g.save();
  g.translate(...a);
  g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
  poly(ink, -6, -width - 3, d + 6, -end - 3, d + 6, end + 3, -6, width + 3);
  poly(tint, -4, -width, d + 3, -end, d + 3, end, -4, width);
  poly("#0006", 0, 1, d - 1, 0, d, end, -1, width);
  poly(accent, 0, -width, d - 6, -end - 1, d - 12, -end + 3, 5, -width + 4);
  g.restore();
}
function limb(joints, c, armor, leg, far, glove) {
  const [a, j, b] = joints;
  bone(a, j, leg ? 22 : 16, leg ? 15 : 11, armor, c);
  oval(...j, leg ? 17 : 13, leg ? 17 : 13, ink);
  bone(j, b, leg ? 16 : 15, leg ? 12 : 11, far ? "#283449" : glove, c);
  oval(...j, leg ? 12 : 9, leg ? 12 : 9, far ? "#283850" : armor);
  ring(...j, leg ? 9 : 6, c, 2);
  if (leg) {
    g.save();
    g.translate(...b);
    g.rotate(clamp((b[1] - j[1] - 57) * 0.016, -1.3, 0.15));
    poly(ink, -15, -15, 6, -17, 18, -6, 32, -2, 34, 10, -15, 10);
    poly(armor, -11, -13, 4, -12, 26, 1, -11, 3);
    line(c, 5, -11, 7, 29, 7);
    line(c, 3, 2, -6, 16, -1);
    g.restore();
  } else {
    oval(...b, 19, 17, ink);
    oval(...b, 15, 14, glove);
    poly(c, b[0] - 9, b[1] - 8, b[0] + 8, b[1] - 13, b[0] + 15, b[1] - 3, b[0] + 1, b[1] - 5);
    line("#f0fcff", 3, b[0] + 11, b[1] - 6, b[0] + 13, b[1] + 4);
  }
}

export function drawFighter(p, scene, champion) {
  const { frame } = scene,
    c = colors[p.i],
    armor = p.i ? "#531d43" : "#174565",
    glove = p.i ? "#be3169" : "#187eae";
  const pale = p.i ? "#f6cddc" : "#c9f7ff";
  const a = p.attack,
    n = a?.name;
  const phase = a ? a.age - a.wind : 0;
  const extend = a ? clamp(1 - Math.max(-phase / 6, phase / 12), 0, 1) : 0;
  const load = a ? Math.sin(Math.PI * clamp(a.age / a.wind, 0, 1)) : 0;
  const leap = n === "dive" ? Math.sin(Math.PI * Math.min(1, a.age / (a.wind + 9))) : 0;
  const hurt = Math.min(1, p.stun / 10);
  const walk = p.walk * Math.sin(p.step * 0.18);
  const bob = Math.sin(frame * 0.12 + p.i) * 4 + Math.abs(walk) * 7;
  const z = leap * 137 + Math.sin((Math.PI * p.air) / 36) * 68;
  const ko = !p.hp;
  const rise = ko ? 0 : z;
  const punch = n === "jab" || n === "cross" || n === "super" || n === "upper";
  const kick = n === "kick" || n === "sweep" || n === "dive";
  const crouch = (n === "sweep" ? 38 : 0) + load * 14 + (p.blocking ? 17 : 0);
  const hx = extend * 14 - hurt * 11;
  const hy = -134 + bob + crouch;
  const tilt = 0.12 + extend * (kick ? -0.58 : 0.34) - 0.2 * load - 0.4 * hurt + walk * 0.06;
  const sx = hx + Math.sin(tilt) * 79,
    sy = hy - Math.cos(tilt) * 79;
  g.save();
  g.translate(p.x, 572);
  oval(0, 1, 105 - rise * 0.22, 13, "#050818a8");
  oval(0, 0, 88 - rise * 0.18, 7, c + "28");
  g.scale(p.dir, 1);
  g.translate(0, -rise);
  if (ko) {
    g.translate(70, -48);
    g.rotate(-Math.PI / 2);
  }
  const rear = [hx - 17, hy],
    front = [hx + 16, hy];
  const backFoot = [-86 + walk * 26, -10 - Math.max(0, -walk) * 27 - leap * 66];
  const leadFoot = [44 - walk * 23, -10 - Math.max(0, walk) * 27 - leap * 39];
  if (kick) {
    leadFoot[0] += 120 * extend + 18 * load;
    leadFoot[1] -= load * 67 + extend * (n === "sweep" ? 28 : n === "dive" ? 12 : 153);
  }
  const lead = [sx + 19, sy + 7],
    back = [sx - 22, sy + 5];
  const hands = [
    [sx + 63, sy - 5],
    [sx + 35, sy + 3],
  ];
  if (p.blocking) {
    hands[0] = [sx + 58, sy - 38];
    hands[1] = [sx + 35, sy - 32];
  } else if (punch) {
    const index = n === "jab" ? 0 : 1;
    hands[index] = [
      sx + 57 + extend * (index ? 43 : 61) - load * 43,
      sy + 16 - extend * (n === "upper" ? 96 : 4) + load * 41,
    ];
    if (n === "super") hands[0] = [sx + 57 + extend * 69, sy + 26];
  } else if (champion) hands[1] = [sx - 21, sy - 101];
  if (hurt > 0 && !p.blocking) {
    hands[0] = [sx + 71, sy + 15];
    hands[1] = [sx - 75, sy + 52];
  }
  const rearArm = chain(lead, hands[0], 61, -1),
    nearArm = chain(back, hands[1], 66, -1);
  // Split scarf with two independently trailing ends.
  const wave = Math.sin(frame * 0.16) * 13;
  if (p.i) {
    poly(
      "#240f2c",
      sx - 10,
      sy - 52,
      sx - 68,
      sy - 68,
      sx - 99,
      sy - 35 + wave,
      sx - 142,
      sy - 26 + wave,
      sx - 95,
      sy - 7 + wave,
      sx - 37,
      sy - 37,
      sx + 3,
      sy - 31,
    );
    line("#cb3977", 5, sx - 20, sy - 51, sx - 65, sy - 59, sx - 101, sy - 27 + wave);
  }
  poly(
    glove,
    sx + 5,
    sy - 23,
    sx - 44,
    sy - 15,
    sx - 91,
    sy + wave,
    sx - 150,
    sy - 9 - wave,
    sx - 98,
    sy + 17,
    sx - 54,
    sy + 6,
    sx - 20,
    sy + 15,
  );
  line(c, 3, sx - 30, sy - 16, sx - 84, sy + wave, sx - 130, sy - 4 - wave);
  limb(rearArm, glove, ink, false, true, glove);
  limb(chain(rear, backFoot, 81, 1), glove, "#192439", true, true, glove);
  limb(chain(front, leadFoot, 83, 1), c, armor, true, false, glove);
  g.save();
  g.translate(hx, hy);
  g.rotate(tilt);
  // Torso, rib plates and high collar.
  poly(ink, -30, 7, -34, -30, -46, -76, -28, -95, 29, -91, 43, -62, 28, -27, 30, 9);
  poly(armor, -27, -7, -25, -30, -40, -76, -24, -88, 26, -85, 35, -61, 20, -22, 24, -6);
  poly(pale, -32, -79, -15, -87, 31, -78, 27, -59, 6, -45, -18, -60);
  poly(glove, -32, -78, 9, -60, 31, -76, 24, -53, 7, -44, -22, -60);
  for (let k = 0; k < 3; k++) line(ink, 6, -12, -42 + k * 11, 6, -37 + k * 11, 22, -41 + k * 11);
  line(c, 7, -29, -7, 22, -4);
  line(pale, 4, -10, -7, 4, -6);
  // Angular helmet, opaque face plate and glowing eye slit.
  g.translate(4, -107);
  g.rotate(-tilt * 0.7 + 0.05);
  poly(ink, -28, -15, -12, -34, 17, -28, 29, -13, 26, 8, 17, 24, -15, 20, -26, 2);
  poly(armor, -22, -14, -9, -28, 17, -24, 25, -10, 16, -4, -15, 6, -24, -4);
  poly(pale, -20, -18, -10, -29, 12, -26, 21, -20, -9, -19, -22, -8);
  poly(glove, -25, -10, -36, p.i ? -42 : -17, -10, -11, 5, 0, -11, 2);
  line(c, 5, 1, -7, 14, -3, 26, -6);
  line("#fff", 2, 12, -4, 22, -5);
  poly(glove, 2, 6, 24, 2, 18, 18, 5, 14);
  line(c, 7, -20, 16, 0, 22, 21, 21);
  g.restore();
  limb(nearArm, c, armor, false, false, glove);
  if (a && phase < 10 && phase > -6) {
    const point = kick ? leadFoot : n === "jab" ? rearArm[2] : nearArm[2];
    flare(...point, 32 + extend * 20, c);
    if (kick) {
      g.save();
      g.globalAlpha = extend;
      ring(hx, hy, 161, c, 9, -0.69, 0.62);
      ring(hx, hy, 173, "#fff", 3, -0.48, 0.44);
      g.restore();
    }
    if (n === "super") {
      g.save();
      g.globalAlpha = extend;
      poly(c, 70, sy - 12, 345, sy - 39, 385, sy + 17, 337, sy + 60, 70, sy + 43);
      poly("#fff", 116, sy + 4, 378, sy + 16, 126, sy + 34);
      ring(320, sy + 15, 52, c, 8);
      g.restore();
    }
  }
  if (p.blocking) ring(0, -150, 112, "#bbf6ff", 5, -1.1, 1.1);
  g.restore();
}
