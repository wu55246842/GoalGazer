// Centreline sampled by arc length. Positive lateral offset is to the driver's right.
const course = [
  [600, 590],
  [900, 590, 1080, 608, 1080, 425],
  [1080, 260, 883, 405, 777, 292],
  [664, 168, 723, 110, 503, 110],
  [254, 110, 122, 110, 122, 255],
  [122, 413, 386, 216, 386, 452],
  [386, 575, 463, 590, 600, 590],
];
const path = [];
let total = 0,
  prev = course[0];
for (const [bx, by, cx, cy, dx, dy] of course.slice(1)) {
  const [ax, ay] = prev;
  for (let i = 0; i <= 320; i++) {
    const t = i / 320,
      u = 1 - t;
    const cubic = (a, b, c, d) => a * u ** 3 + 3 * b * u * u * t + 3 * c * u * t * t + d * t ** 3;
    const x = cubic(ax, bx, cx, dx),
      y = cubic(ay, by, cy, dy);
    total += Math.hypot(x - prev[0], y - prev[1]);
    const angle = Math.atan2(
      (by - ay) * u * u + 2 * (cy - by) * u * t + (dy - cy) * t * t,
      (bx - ax) * u * u + 2 * (cx - bx) * u * t + (dx - cx) * t * t,
    );
    while (path.length <= total) path.push({ x, y, angle });
    prev = [x, y];
  }
}
export const length = path.length;
export const point = (s) => path[((Math.round(s) % length) + length) % length];
for (const [i, p] of path.entries()) {
  const delta = point(i + 36).angle - point(i - 36).angle;
  p.bend = Math.atan2(Math.sin(delta), Math.cos(delta)) / 72;
}
export const pads = [155, 590, 940, 1340, 1700, 2140].map((s, i) => ({ s, offset: i % 2 ? 32 : -32 }));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const plans = Array.from({ length: 12 }, (_, i) => i);
const finish = length * 3;
const metres = (x) => Math.round((x * 66) / (60 * 3.6));
export function createApex(round = 1, first = 0) {
  let frame = 0,
    winner = -1,
    opener = first;
  const cars = [0, 1].map((i) => ({
    i,
    s: 0,
    v: 0,
    offset: i ? 27 : -27,
    lateral: 0,
    nitro: 46,
    boost: 0,
    pad: 0,
    slip: false,
    drift: false,
    passes: 0,
    flash: 0,
    contact: 0,
    marks: [],
    heading: 0,
  }));
  function grid(seed) {
    opener = seed;
    cars.forEach((p) => (p.offset = p.i === seed ? 27 : -27));
  }
  grid(first);
  function drive(p, q, plan) {
    const mode = plan % 4,
      style = Math.floor(plan / 4);
    const road = point(p.s),
      ahead = point(p.s + 85),
      turn = Math.abs(road.bend),
      curve = Math.abs(ahead.bend);
    const gap = q.s - p.s,
      behind = gap > 0;
    const target = pads.find((z) => z.s >= p.s % length) ?? pads[0];
    const toPad = (target.s - (p.s % length) + length) % length;
    const inside = Math.sign(ahead.bend || road.bend);
    let lane = curve > 0.002 ? inside * 29 : 0;
    if (mode === 1) lane = turn > 0.004 ? Math.sign(road.bend) * 12 : -lane;
    if (mode === 2) lane = behind && gap < 275 ? q.offset : lane * 0.42;
    if (mode === 3) lane = toPad < 225 ? target.offset : lane * 0.55;
    // Pull out of the slipstream before reaching the rear bumper.
    if (behind && gap < 95 && Math.abs(lane - q.offset) < 32) lane = q.offset >= 0 ? -33 : 33;
    if (!behind && -gap < 65 && Math.abs(lane - q.offset) < 32) lane = p.offset;
    const lateral = clamp(p.lateral * 0.74 + (lane - p.offset) * 0.048, -2.05, 2.05);
    p.lateral = lateral;
    p.offset = clamp(p.offset + lateral, -41, 41);
    const slip = behind && gap < 255 && Math.abs(q.offset - p.offset) < 29;
    p.slip = slip;
    p.drift = mode === 1 && turn > 0.004;
    const clear = curve < 0.003 && turn < 0.003;
    const sprint = finish - p.s < 520;
    const deploy =
      style === 0
        ? p.nitro >= 34
        : style === 1
          ? clear && p.nitro >= 28
          : p.nitro >= 82 || (behind && gap > 80 && p.nitro >= 46);
    if (!p.boost && (deploy || (sprint && p.nitro >= 14))) p.boost = Math.min(88, Math.floor(p.nitro / 0.64));
    if (p.boost) {
      p.nitro = Math.max(0, p.nitro - 0.64);
      p.boost--;
    } else p.nitro = Math.min(100, p.nitro + 0.078 + (p.drift ? 0.23 : 0) + (slip ? 0.14 : 0));
    if (p.pad) p.pad--;
    if (p.flash) p.flash--;
    if (p.contact) p.contact--;
    const corner = Math.min(1.55, Math.max(turn, curve * 0.68) * 102);
    const speed =
      3.53 -
      [0.98, 0.66, 0.83, 0.84][mode] * corner +
      (mode === 0 ? 0.1 : 0) +
      (slip ? (mode === 2 ? 0.74 : 0.48) : 0) +
      (p.boost ? (clear ? 1.32 : 0.56) : 0) +
      (p.pad ? 1.18 : 0);
    p.v += clamp(speed - p.v, -0.125, 0.085);
    const ds = p.v / clamp(1 - road.bend * p.offset, 0.77, 1.27);
    p.heading = Math.atan2(lateral, p.v) * 0.36 + (p.drift ? Math.sign(road.bend) * 0.33 : 0);
    if (toPad < ds && Math.abs(p.offset - target.offset) < 19) {
      p.pad = 38;
      p.nitro = Math.min(100, p.nitro + 10);
    }
    return ds;
  }
  return {
    cars,
    frames: 12,
    planCount: 12,
    steer: (_, plan) => plan,
    start: grid,
    get frame() {
      return frame;
    },
    get finished() {
      return cars.some((p) => p.s >= finish);
    },
    advance(orders) {
      frame++;
      if (frame <= 65) return;
      if (round > 1 && frame === 66) cars[(opener + round) % 2].v = 0.2;
      const old = cars.map(({ s, offset }) => ({ s, offset }));
      const ds = cars.map((p, i) => drive(p, old[1 - i], orders[i]));
      const [a, b] = cars;
      // Resolve side contact and rear-end contact in track coordinates.
      const front = old[0].s === old[1].s ? opener : Number(old[1].s > old[0].s);
      const lead = cars[front],
        chase = cars[1 - front];
      if (lead.s - chase.s < 52 && Math.abs(a.offset - b.offset) < 29) {
        const sign = a.offset > b.offset ? 1 : -1;
        const m = clamp((a.offset + b.offset) / 2, -26, 26);
        if (lead.s - chase.s > 41) {
          ds[chase.i] = Math.min(ds[chase.i], ds[front]);
          chase.v *= 0.96;
        } else {
          a.offset = m + sign * 15;
          b.offset = m - sign * 15;
          a.lateral = sign * 0.75;
          b.lateral = -sign * 0.75;
        }
        a.contact = b.contact = 6;
      }
      for (const p of cars) {
        p.s += ds[p.i];
        if (frame % 2 === 0) {
          p.marks.push({ s: p.s, offset: p.offset, drift: p.drift, boost: p.boost || p.pad });
          if (p.marks.length > 16) p.marks.shift();
        }
      }
      if (chase.s > lead.s && old[front].s > old[chase.i].s && chase.s > 100) {
        chase.passes++;
        chase.flash = 55;
      }
      if (Math.max(a.s, b.s) >= finish) {
        // Compare exact line crossing fractions, even on a photo finish.
        const times = ds.map((d, i) => (finish - old[i].s) / d);
        winner = times[0] === times[1] ? -1 : Number(times[1] < times[0]);
      }
    },
    snapshot() {
      const scores = cars.map((p) =>
        p.i === winner || (this.finished && winner < 0) ? 3 : Math.min(2, Math.floor(p.s / length)),
      );
      const gap = metres(Math.abs(cars[0].s - cars[1].s));
      return {
        scores,
        finished: this.finished,
        winner,
        options: [plans, plans],
        hints: cars.map(
          (p, i) =>
            "领先" +
            metres(p.s - cars[1 - i].s) +
            " 氮" +
            Math.round(p.nitro) +
            ":" +
            Math.round(cars[1 - i].nitro) +
            " 剩" +
            Math.max(0, metres(finish - p.s)) +
            (Math.abs(point(p.s + 85).bend) > 0.004 ? " 弯道" : " 直道"),
        ),
        stats: cars.map(
          (p) => "时速 " + Math.round(p.v * 66) + " · 氮气 " + Math.round(p.nitro) + " · 超车 " + p.passes,
        ),
        situation:
          frame <= 65
            ? "准备发车"
            : gap < 10
              ? "并排争先"
              : (cars[0].s > cars[1].s ? "蓝" : "粉") + "方领先 " + gap + " m",
      };
    },
  };
}
