import { dot, glow, mount, sky, text, type Challenge } from "./rounds";

const positions = {
  A: [78, 255],
  B: [232, 112],
  C: [219, 400],
  D: [410, 78],
  E: [414, 247],
  F: [415, 435],
  G: [604, 135],
  H: [605, 380],
  I: [763, 254],
} as const;
type Station = keyof typeof positions;
const lanes: [Station, Station, number][] = [
  ["A", "B", 2],
  ["A", "C", 3],
  ["B", "D", 3],
  ["B", "E", 2],
  ["C", "E", 2],
  ["C", "F", 2],
  ["D", "E", 2],
  ["D", "G", 3],
  ["E", "F", 2],
  ["E", "G", 3],
  ["E", "H", 2],
  ["F", "H", 4],
  ["G", "H", 2],
  ["G", "I", 4],
  ["H", "I", 3],
];

function expedition(): Challenge {
  const beacons = Math.random() < 0.5 ? "BFG" : "CDH";
  const collected = new Set<Station>();
  let fuel = 12,
    supplied = false;
  const trail: Station[] = ["A"];
  const here = () => trail[trail.length - 1];
  const paths = () =>
    lanes.flatMap(([a, b, cost]) => {
      const to = a === here() ? b : b === here() ? a : null;
      if (!to || fuel < cost || (to === "I" && collected.size < 2)) return [];
      return [{ to, cost }];
    });
  return {
    title: "星潮航线",
    english: "STELLAR PASSAGE",
    accent: "#70eaff",
    limit: 8,
    goal: "收集两枚金色信标后抵达 I。航线数字为油耗，E 首次停靠补充 3 点燃料。",
    rules:
      "沿双向航道从 A 前往 I，先收集至少两个不同的信标。lanes 为 [站点,站点,油耗]。E 只在首次到达时补充 3 燃料，上限 12。尽量节约燃料，切勿来回空转。",
    stats: () => ["燃料", fuel, 12, "信标", collected.size],
    state: () => ({
      location: here(),
      trail,
      lanes,
      fuel,
      beacons: [...beacons],
      collected: [...collected],
      refuelAvailable: !supplied,
    }),
    choices: () => paths().map(({ to }) => ({ action: "JUMP", to })),
    play({ to }) {
      const next = paths().find((p) => p.to === to)!;
      fuel -= next.cost;
      trail.push(next.to);
      let extra = "";
      if (next.to === "E" && !supplied) {
        fuel = Math.min(12, fuel + 3);
        supplied = true;
        extra = " · 完成补给";
      }
      if (beacons.includes(to) && !collected.has(next.to)) {
        collected.add(next.to);
        extra = " · 已回收信标";
      }
      return `跃迁至 ${to} · 燃料 −${next.cost}${extra}`;
    },
    won: () => here() === "I",
    score: () => collected.size * 100 + (here() === "I" ? 300 + fuel * 20 : 0),
    draw(c, t, p) {
      sky(c, "#060c25", "#151037");
      glow(c, 184, 60, 380, "#214484c0");
      glow(c, 680, 425, 360, "#5c2ea1a0");
      for (let i = 1; i < 235; i++) {
        const x = 420 + Math.sin(i * 76) * 416,
          y = (i * 173.31) % 546;
        dot(c, x, y, i % 9 ? 0.9 : 1.9, "#aacaff99");
        if (!(i % 17)) glow(c, x, y, 5 + 2 * Math.sin(t + i), "#98bcff");
      }
      c.lineCap = "round";
      for (const [a, b, cost] of lanes) {
        const [x, y] = positions[a],
          [u, v] = positions[b];
        const active = (a === here() || b === here()) && paths().some((r) => r.to === a || r.to === b);
        const used = trail.some(
          (point, i) => (point === a && trail[i + 1] === b) || (point === b && trail[i + 1] === a),
        );
        const color = used ? "#56eacc" : active ? "#80d7ff" : "#6579a1";
        c.strokeStyle = color;
        c.lineWidth = active || used ? 3 : 1.5;
        c.setLineDash(used ? [] : [6, 6]);
        c.lineDashOffset = active ? -t * 18 : 0;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(u, v);
        c.stroke();
        c.setLineDash([]);
        dot(c, (x + u) / 2, (y + v) / 2, 17, "#0a1233");
        text(c, String(cost), (x + u) / 2, (y + v) / 2, 21, active ? "#fff" : "#adbfde");
      }
      for (const id of Object.keys(positions) as Station[]) {
        const [x, y] = positions[id];
        const beacon = beacons.includes(id) && !collected.has(id);
        const color = beacon
          ? "#ffd16a"
          : id === "E" && !supplied
            ? "#74f5ab"
            : id === "I"
              ? "#ff9adb"
              : collected.has(id)
                ? "#53edd0"
                : "#8ab2ff";
        glow(c, x, y, 60, color + "88");
        const sphere = c.createRadialGradient(x - 10, y - 12, 0, x, y, 32);
        sphere.addColorStop(0, color);
        sphere.addColorStop(0.35, color + "ac");
        sphere.addColorStop(1, "#0b102a");
        dot(c, x, y, 30, "#11193b");
        dot(c, x, y, 30, sphere);
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.stroke();
        c.beginPath();
        c.ellipse(x, y, 41, 13, -0.35, 0, Math.PI);
        c.stroke();
        text(c, id, x, y, 29, "#fff");
        const label = beacon
          ? "◆ 信标"
          : id === "I"
            ? "星门"
            : id === "A"
              ? "母港"
              : id === "E" && !supplied
                ? "+3 补给"
                : collected.has(id)
                  ? "已收集"
                  : "";
        text(c, label, x, y + 50, 19, color);
      }
      const [x, y] = positions[here()];
      const [a, b] = positions[trail.at(-2) ?? here()];
      const ease = p * p * (3 - 2 * p);
      c.save();
      c.translate(a + (x - a) * ease, b + (y - b) * ease - 48 + 3 * Math.sin(3 * t));
      if (p < 1) c.rotate(Math.atan2(y - b, x - a) + Math.PI / 2);
      glow(c, 0, 12, 25, "#53eefa");
      c.fillStyle = "#fff";
      c.fill(new Path2D("M0 -18 L15 15 L0 9 L-15 15 Z"));
      c.fillStyle = "#4279ed";
      c.fill(new Path2D("M0 -8 L6 8 L0 5 L-6 8 Z"));
      c.restore();
      text(c, "航迹   " + trail.join("  ›  "), 420, 522, 20, "#add8fc");
    },
  };
}
mount(expedition);
