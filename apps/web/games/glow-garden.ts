import { dot, glow, mount, sky, text, type Challenge } from "./rounds";

const cells = Array.from({ length: 16 }, (_, i) => "ABCD"[i % 4] + (1 + Math.floor(i / 4)));
function affected(index: number) {
  return cells.flatMap((_, i) => {
    const distance = Math.abs((i % 4) - (index % 4)) + Math.abs(Math.floor(i / 4) - Math.floor(index / 4));
    return distance <= 1 ? [i] : [];
  });
}

function garden(): Challenge {
  const flowers = cells.map(() => true);
  const lit = () => flowers.filter(Boolean).length;
  function flip(index: number) {
    for (const i of affected(index)) flowers[i] = !flowers[i];
  }
  // Every toggle is its own inverse. Scramble from the goal for a guaranteed solution.
  do {
    flowers.fill(true);
    const pool = [...cells.keys()];
    for (let n = 0; n < 4; n++) flip(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  } while (lit() > 12 || lit() < 4);
  const history: string[] = [];
  const initial = lit();
  return {
    title: "萤火庭院",
    english: "FIREFLY GARDEN",
    accent: "#c4f081",
    limit: 8,
    goal: "每次翻转一朵花及上下左右的邻花。八步内点亮全部 16 朵花。",
    rules:
      "点亮所有花朵。列为 A 到 D，行为 1 到 4。选择某格同时翻转它和上下左右邻格，亮变暗，暗变亮。初始局面由全亮翻转四个不同格产生。观察 dark，提前推演组合。重复选同一格会抵消。",
    stats: () => ["亮灯", lit(), 16, "剩余步数", 8 - history.length],
    state: () => ({
      dark: cells.filter((_, i) => !flowers[i]),
      lit: cells.filter((_, i) => flowers[i]),
      history,
    }),
    choices: () => cells.map((cell) => ({ action: "BLOOM", cell })),
    play({ cell }) {
      flip(cells.indexOf(cell));
      history.push(cell);
      return `翻转 ${cell} · 尚有 ${16 - lit()} 朵未点亮`;
    },
    won: () => lit() === 16,
    score: () => Math.max(0, lit() - initial) * 25 + (lit() === 16 ? 250 + 30 * (8 - history.length) : 0),
    draw(c, t, p) {
      sky(c, "#122f38", "#071e26");
      glow(c, 410, 48, 555, "#3a7b604a");
      // Fronds on both banks, with drifting fireflies reflected in the water.
      for (let i = 0; i < 68; i++) {
        c.save();
        c.translate(i % 2 ? 818 - 85 * Math.sin(i * 6) : 20 + 85 * Math.sin(i * 5), (i * 63) % 556);
        c.rotate(i * 5 + 0.04 * Math.cos(t + i));
        c.fillStyle = ["#163e39", "#245046", "#15463e", "#183535"][i % 4];
        c.beginPath();
        c.ellipse(0, 0, 32 + (i % 3) * 9, 13 + (i % 4) * 2, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#42736688";
        c.fillRect(-28, 0, 56, 1.5);
        c.restore();
      }
      for (let i = 0; i < 32; i++) {
        const x = (i % 2 ? 750 : 88) + 75 * Math.sin(i * 37 + t * 0.27);
        const y = 265 + 236 * Math.sin(i * 89 + t * 0.13);
        glow(c, x, y, 12 + 5 * Math.sin(t * 2 + i), "#bfe15f88");
        dot(c, x, y, 2, "#e1fc8b");
      }
      for (let n = 0; n < 4; n++) {
        text(c, "ABCD"[n], 255 + 110 * n, 35, 26, "#b5dac5");
        text(c, String(n + 1), 165, 111 + 108 * n, 26, "#b5dac5");
      }
      const last = cells.indexOf(history.at(-1) ?? "");
      const touched = last >= 0 ? affected(last) : [];
      cells.forEach((cell, i) => {
        const x = 255 + 110 * (i % 4),
          y = 111 + 108 * Math.floor(i / 4);
        const on = flowers[i];
        c.save();
        c.translate(x, y);
        if (touched.includes(i)) {
          c.scale(1 + 0.13 * Math.sin(p * Math.PI), 1 + 0.13 * Math.sin(p * Math.PI));
          c.strokeStyle = i === last ? "#fff6ad" : "#a2f9b68c";
          c.lineWidth = i === last ? 3 : 1.5;
          c.beginPath();
          c.roundRect(-51, -51, 102, 102, 21);
          c.stroke();
        }
        dot(c, 0, 5, 47, "#031c1e");
        dot(c, 0, 0, 47, on ? "#337451" : "#1d4846");
        c.strokeStyle = on ? "#69a763" : "#2b635d";
        c.lineWidth = 2;
        c.stroke();
        for (let k = 0; k < 8; k++) {
          c.rotate(Math.PI / 4);
          c.fillStyle = on ? "#79af68" : "#386260";
          c.fillRect(0, 0, 1, 44);
        }
        c.rotate(0.1 * Math.cos(i + t));
        if (on) glow(c, 0, 0, 61, "#fadd58b8");
        for (let k = 0; k < 8; k++) {
          c.rotate(Math.PI / 4);
          c.fillStyle = on ? (k % 2 ? "#faca61" : "#fff6ad") : "#437875";
          c.beginPath();
          c.ellipse(0, -21, on ? 10 : 7, on ? 16 : 11, 0, 0, Math.PI * 2);
          c.fill();
        }
        dot(c, 0, 0, 14, on ? "#ea8827" : "#0f3539");
        dot(c, 0, 0, 9, on ? "#fff790" : "#224e52");
        c.restore();
      });
      text(c, history.length ? history.join("  ·  ") : "黄花已亮    /    青花未亮", 420, 515, 21, "#d5e9c9");
    },
  };
}
mount(garden);
