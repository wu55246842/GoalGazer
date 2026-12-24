import { mount, sky, dot, text, glow, type Brush, type Challenge } from "./rounds";
import { box, path, line } from "./paint";

function car(c: Brush, x: number, y: number, s: number, red = false) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const color = red ? "#ff565f" : "#30eaf4";
  box(c, -79, -7, 158, 22, 10, "#11142b");
  for (const k of [-77, 47]) box(c, k, -52, 30, 60, 9, "#100d26");
  path(c, "M-81 -16L-84 -48L-56 -61L-37 -89H37L56 -61L84 -48L81 -16L58 -4H-58Z", color);
  path(c, "M-48 -59L-31 -82H31L48 -59Z M-77 -41H77L63 -12H-63Z", "#191d48");
  path(c, "M-33 -82H13L-16 -59H-47Z", "#5e6398");
  box(c, -86, -57, 172, 8, 4, "#18132e");
  for (const k of [-67, 26]) {
    box(c, k, -38, 41, 11, 4, "#ff2746");
    box(c, k + 3, -36, 35, 4, 2, "#fff2db");
    glow(c, k + 18, -32, 28, "#ff335777");
  }
  box(c, -19, -31, 38, 14, 2, "#fff5bd");
  c.restore();
}

function race(): Challenge {
  const mirror = Math.random() < 0.5;
  const course = (
    Math.random() < 0.5
      ? [
          [1, 0],
          [2, 1],
          [1, 2],
          [0, 2],
          [2, 1],
          [1, 0],
          [0, 1],
        ]
      : [
          [0, 2],
          [1, 2],
          [2, 0],
          [0, 1],
          [1, 0],
          [2, 1],
          [0, 2],
        ]
  ).map(([block, pad]) => ({ block: mirror ? 2 - block : block, pad: mirror ? 2 - pad : pad }));
  let lane = 1,
    prev = 1,
    boost = 2,
    distance = 0,
    step = 0,
    damage = 0,
    delta = 0;
  return {
    title: "霓虹飞驰",
    english: "NEON SPRINT",
    accent: "#68ecff",
    limit: 7,
    goal: "七段跑满 12 公里。蓝箭头和氮气各加 1，撞车本段归零，撞两次出局。",
    rules:
      "七段累计至少12公里，撞车两次出局。车道0左1中2右，每次可保持或横移一条。course从当前段开始，block有车，pad有加速带。每段基础1公里，压中pad加1，使用BOOST再加1，氮气共两次。撞车本段0公里且照扣氮气。",
    stats: () => ["里程", distance, 16, "氮气", boost],
    state: () => ({ lane, boost, distance, damage, course: course.slice(step), target: 12 }),
    choices: () =>
      damage >= 2
        ? []
        : [0, 1, 2]
            .filter((n) => Math.abs(n - lane) <= 1)
            .flatMap((n) =>
              (boost ? ["DRIVE", "BOOST"] : ["DRIVE"]).map((action) => ({ action, lane: String(n) })),
            ),
    play(move) {
      const gate = course[step++];
      prev = lane;
      lane = Number(move.lane);
      const nitro = Number(move.action === "BOOST");
      boost -= nitro;
      delta = 1 + Number(gate.pad === lane) + nitro;
      if (lane === gate.block) {
        damage++;
        delta = 0;
      }
      distance += delta;
      return (
        ["左道", "中道", "右道"][lane] +
        (delta ? (nitro ? " · 氮气" : "") + " · 前进 " + delta + " 公里" : " · 碰撞！本段未计里程")
      );
    },
    won: () => step === course.length && distance >= 12,
    score: () => distance * 50 - damage * 25,
    draw(c, t, p) {
      sky(c, "#170f43", "#fa519e");
      glow(c, 420, 164, 200, "#e03d9b");
      dot(c, 420, 162, 101, "#ffba68");
      for (let y = 106; y < 220; y += 14) box(c, 312, y, 216, (y - 65) / 18, 0, "#873573");
      for (let j = 0; j < 38; j++) {
        const x = j * 23,
          h = 20 + Math.abs(x - 420) * 0.18 + 56 * Math.sin(j * 45) ** 2;
        box(c, x, 214 - h, 24, h + 3, 0, j % 2 ? "#241748" : "#311954");
        for (let y = 222 - h; y < 198; y += 14) box(c, x + 4, y, 10, 4, 0, j % 3 ? "#ba55bf" : "#39c3de");
      }
      box(c, 0, 210, 840, 336, 0, "#351e5b");
      for (let k = 0; k < 12; k++) {
        const z = ((k + t * 0.9 + p * 2) % 12) / 12;
        box(c, 0, 210 + z * z * 336, 840, 1 + z * 2, 0, "#b436a5");
      }
      path(c, "M350 207H490L850 546H-10Z", "#12152d");
      for (const a of [-1, 1]) {
        line(c, "M" + (420 + a * 70) + " 207L" + (420 + a * 430) + " 546", "#ff68df", 7);
        line(c, "M" + (420 + a * 23) + " 207L" + (420 + a * 143) + " 546", "#6e66a3", 4);
      }
      const x = (l: number, z: number) => 420 + (l - 1) * (46 + z * 238);
      for (let j = 2; j >= -1; j--) {
        const gate = course[step + j];
        if (!gate) continue;
        const depth = 0.64 - j * 0.29 - (1 - p) * 0.29;
        if (depth < 0) continue;
        const z = depth ** 2;
        if (z >= 0.85) continue;
        const y = 210 + 336 * z,
          s = 0.18 + z * 1.41;
        c.save();
        c.translate(x(gate.pad, z), y);
        c.scale(s, s);
        glow(c, 0, -12, 98, "#23efffb3");
        for (let k = 0; k < 2; k++) {
          path(c, "M-76 0L0 -33L76 0V16L0 -13L-76 16Z", "#54fafa");
          c.translate(0, -32);
        }
        c.restore();
        car(c, x(gate.block, z), y, s, true);
      }
      const u = prev + (lane - prev) * p * p * (3 - 2 * p);
      const cx = x(u, 0.8);
      if (delta >= 2 && p < 1) glow(c, cx, 485, 137, "#27d9ff");
      car(c, cx, 490, 1.14);
      if (!delta && step && p < 1) box(c, 0, 0, 840, 546, 0, "rgba(255,50,54," + 0.45 * (1 - p) + ")");
      box(c, 20, 17, 800, 57, 16, "#100c2add");
      text(c, "赛段 " + Math.min(step + 1, 7) + " / 7", 151, 47, 26, "#ffd4ff");
      text(c, distance + " / 12 km", 417, 47, 30, "#85ffff");
      text(c, "碰撞 " + damage + " / 2", 684, 47, 26, "#ff9eac");
      ["左道", "中道", "右道"].forEach((v, j) =>
        text(c, v, 149 + j * 271, 518, 24, j === lane ? "#62ffff" : "#aba8d6"),
      );
    },
  };
}
mount(race);
