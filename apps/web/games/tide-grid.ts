import { mount, sky, dot, text, glow, type Challenge } from "./rounds";
import { box, path, line, oval } from "./paint";

function island(): Challenge {
  const invert = Math.random() < 0.5;
  const days = [
    [5, 2, 3],
    [1, 3, 4],
    [2, 1, 4],
    [4, 1, 3],
    [1, 5, 4],
    [2, 3, 4],
    [1, 2, 4],
  ].map(([a, b, demand]) => ({ sun: invert ? b : a, wind: invert ? a : b, demand }));
  let day = 0,
    battery = 2,
    backup = 1,
    online = true,
    previous = "";
  return {
    title: "潮汐电站",
    english: "TIDAL MICROGRID",
    accent: "#77efd7",
    limit: 7,
    goal: "每天接入光伏或风电，连续供电七天。余电最多存 5 格，缺电时自动应急一次。",
    rules:
      "每天选择SOLAR（sun）或WIND（wind）供电。预报forecast从今天开始。电池余额=昨日余额+发电-需求demand，最多存5。若不足，备用电源backup自动一次性补2，耗尽后无法再用。任意日断电即失败。连续供电7天并尽量保留备用电源。",
    stats: () => ["蓄电", battery, 5, "供电天数", day - Number(!online)],
    state: () => ({ battery, backup, forecast: days.slice(day) }),
    choices: () => (online ? [{ action: "SOLAR" }, { action: "WIND" }] : []),
    play({ action }) {
      previous = action;
      const d = days[day++];
      const solar = action === "SOLAR";
      const n = solar ? d.sun : d.wind;
      battery = Math.min(5, battery + n - d.demand);
      const rescue = battery < 0 && backup;
      if (rescue) {
        backup--;
        battery += 2;
      }
      online = battery >= 0;
      battery = Math.max(0, battery);
      return (
        (solar ? "光伏" : "风电") +
        " " +
        n +
        " · 需求 " +
        d.demand +
        (online ? (rescue ? " · 启用应急" : " · 供电正常") : " · 停电")
      );
    },
    won: () => day === 7 && online,
    score: () => 100 * (day - Number(!online)) + (day ? battery * 10 : 0) + (day === 7 && online ? backup * 150 : 0),
    draw(c, t, p) {
      const d = days[Math.min(day, 6)];
      sky(c, d.sun >= 4 ? "#4384c5" : "#496b9b", "#b4efe2");
      const sun = 52 + 4 * d.sun;
      glow(c, 161, 166, 149, "#ffdeb5");
      dot(c, 161, 166, sun, "#ffe6a4");
      for (let i = 0; i < 6; i++) {
        const x = ((i * 173 + t * d.wind * 4) % 1100) - 94;
        const y = 105 + ((i * 47) % 108);
        oval(c, x, y, 79, 13, "#efffffd0");
        oval(c, x - 13, y - 10, 37, 21, "#efffffd0");
      }
      path(c, "M0 257L109 203L209 263L314 188L440 266L537 224L840 276V360H0Z", "#53939c");
      box(c, 0, 273, 840, 273, 0, "#16788d");
      for (let i = 0; i < 72; i++)
        box(c, (i * 79 + 17 * Math.sin(t + i)) % 840, 282 + ((i * 71) % 239), 38, 3, 1, "#79dfdca1");
      oval(c, 420, 372, 385, 76, "#254851");
      oval(c, 420, 350, 385, 72, "#e4bf7e");
      oval(c, 420, 340, 359, 65, "#7cc880");
      for (const x of [140, 202, 264]) {
        c.save();
        c.translate(x, 311);
        line(c, "M0 -9V37", "#4b484d", 7);
        path(c, "M-27 -21H26L12 20H-41Z", "#253684");
        line(c, "M-27 -21H26L12 20H-41Z M0 -21L-14 20 M-34 0H19", "#91e5ff", 3);
        c.restore();
      }
      for (const x of [588, 714]) {
        const y = x === 588 ? 170 : 217;
        line(c, "M" + x + " " + y + "V337", "#ebf5ed", 10);
        c.save();
        c.translate(x, y);
        c.rotate(t * d.wind * 0.64);
        for (let j = 0; j < 3; j++) {
          path(c, "M0 0L-10 -28L0 -83L7 -33Z", "#f9f8df");
          c.rotate((Math.PI * 2) / 3);
        }
        dot(c, 0, 0, 12, "#354b79");
        dot(c, 0, 0, 6, "#ff995b");
        c.restore();
      }
      box(c, 349, 251, 142, 98, 7, "#ffefcf");
      path(c, "M331 257L420 191L509 257Z", "#c75932");
      for (let j = 0; j < 3; j++) box(c, 364 + j * 41, 279, 30, 43, 3, online ? "#ffd358" : "#254056");
      if (previous && p < 1) glow(c, 420 + (previous === "WIND" ? 216 : -216) * (1 - p), 341, 49, "#fffbc3");
      box(c, 17, 17, 806, 65, 18, "#082039df");
      text(c, "光伏 " + d.sun, 151, 50, 29, "#ffdf86");
      text(c, "用电 " + d.demand, 420, 50, 29, "#ffffff");
      text(c, "风电 " + d.wind, 689, 50, 29, "#81eeff");
      box(c, 61, 395, 718, 124, 22, "#082039f2");
      text(c, "电池", 139, 435, 25, "#e4f4ff");
      for (let i = 0; i < 5; i++) box(c, 218 + 62 * i, 419, 52, 32, 7, i < battery ? "#72f9bd" : "#345065");
      text(c, backup ? "应急 +2" : "应急耗尽", 649, 435, 24, backup ? "#ffcf82" : "#97adbc");
      const next = days[day + 1];
      text(
        c,
        next
          ? "明日   光伏 " + next.sun + "   /   风电 " + next.wind + "   /   用电 " + next.demand
          : "最后一天",
        420,
        483,
        24,
        "#bfe5fd",
      );
    },
  };
}
mount(island);
