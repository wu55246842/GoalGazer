import { mount, sky, dot, text, glow, type Challenge, type Brush } from "./rounds";
import { box, path, line, shuffle } from "./paint";

const signs = ["焰", "潮", "叶"];
const colors = ["#ff9869", "#69dbff", "#a7ed85"];
const glyphs = [
  "M0 -39Q10 -20 19 -17L23 -30Q51 8 17 28Q-30 47 -33 4L-18 -21L-14 -4Z",
  "M0 -39Q71 33 0 34Q-64 30 0 -39Z",
  "M-26 25Q-44 -23 33 -36Q40 35 -26 25Z",
];
type Card = { id: string; suit: string; power: number };
function card(c: Brush, card: Card, x: number, y: number, a: number) {
  const k = signs.indexOf(card.suit),
    color = colors[k];
  c.save();
  c.translate(x, y);
  c.rotate(a);
  box(c, -66, -83, 135, 178, 15, "#09081f");
  box(c, -66, -89, 132, 178, 15, color);
  box(c, -62, -85, 124, 170, 12, "#191532");
  line(c, "M-48 -49V-69H-28 M28 -69H48V-49 M-48 49V69H-28 M28 69H48V49", color, 2);
  glow(c, 0, 0, 69, color + "66");
  dot(c, 0, 0, 43, "#100e29");
  path(c, glyphs[k], color);
  line(c, ["M-10 19L0 -6L9 18", "M-10 3Q-15 13 0 19", "M-28 30L17 -18"][k], "#fff5e2", 5);
  text(c, card.id, 0, -63, 23, color);
  text(c, card.suit + " " + card.power, 0, 62, 25, "#fff8e9");
  c.restore();
}

function trials(): Challenge {
  const layout = shuffle(signs);
  const hand = [2, 3, 4, 5, 6].map((power, i) => ({ power, suit: layout[i % 3], id: "ABCDE"[i] }));
  const rounds = shuffle(hand.map((v, i) => ({ field: v.suit, opponent: v.power + (i % 2 === 0 ? 2 : 3) })));
  const used: string[] = [];
  let wins = 0,
    streak = 0,
    bonus = 0;
  const losses = () => used.length - wins;
  const strength = (v: Card, k: number) => v.power + (rounds[k].field === v.suit ? 3 : 0);
  return {
    title: "符文擂台",
    english: "RUNE TRIALS",
    accent: "#f7c780",
    limit: 5,
    goal: "五局三胜。与场地同属性的牌加 3 点，战力必须超过对手。打出的牌无法收回。",
    rules:
      "五局三胜，每张手牌只能用一次。有效战力 = power +（suit与field相同则加3，否则加0）。严格大于对手战力opponent才胜，平局算负。rounds从当前局开始，结合后续场地安排用牌。选id出牌。",
    stats: () => ["胜局", wins, 3, "负局", losses()],
    state: () => ({
      hand: hand.filter((v) => !used.includes(v.id)),
      rounds: rounds.slice(used.length),
      wins,
      losses: losses(),
    }),
    choices: () =>
      losses() === 3
        ? []
        : hand.filter((v) => !used.includes(v.id)).map((v) => ({ action: "CAST", id: v.id })),
    play({ id }) {
      const v = hand.find((h) => h.id === id)!;
      const n = strength(v, used.length),
        other = rounds[used.length].opponent;
      used.push(id);
      if (n > other) {
        wins++;
        streak++;
        bonus += 20 * (streak - 1);
      } else streak = 0;
      return v.suit + " " + id + " · " + n + " 对 " + other + " · " + (n > other ? "胜出" : "失利");
    },
    won: () => wins === 3,
    score: () => wins * 150 + bonus,
    draw(c, t, p) {
      const k = Math.min(4, used.length - (p < 1 ? 1 : 0));
      const { field, opponent } = rounds[k],
        s = signs.indexOf(field);
      sky(c, "#1b1337", "#281a41");
      glow(c, 420, 160, 416, colors[s] + "55");
      for (let j = 0; j < 85; j++)
        dot(
          c,
          Math.sin(j * 46) * 413 + 420,
          260 + Math.cos(j * 65 + t * 0.12) * 250,
          (j % 4) * 0.65,
          "#fff1cba8",
        );
      c.save();
      c.translate(420, 144);
      c.rotate(t * 0.13);
      for (let j = 0; j < 12; j++) {
        line(c, "M-38 -124L0 -141L38 -124L0 -103Z", "#deb3e077", 2);
        c.rotate(Math.PI / 6);
      }
      c.restore();
      dot(c, 420, 144, 107, colors[s]);
      dot(c, 420, 144, 103, "#17102f");
      c.save();
      c.translate(420, 109);
      path(c, glyphs[s], colors[s]);
      c.restore();
      text(c, field + " 场  +3", 420, 187, 30, colors[s]);
      text(c, "我方胜局", 150, 89, 25, "#ecd6ff");
      text(c, "对手战力", 690, 89, 25, "#ecd6ff");
      text(c, wins + " / 3", 150, 149, 40, "#fff3c2");
      text(c, String(opponent), 690, 149, 46, "#ff9b92");
      const preview = rounds[k + 1];
      text(
        c,
        preview ? "下局   " + preview.field + " 场  ·  对手 " + preview.opponent : "决胜局",
        420,
        288,
        26,
        "#fff1d5",
      );
      hand.forEach((v, i) => {
        const x = 104 + i * 158;
        if (!used.includes(v.id)) card(c, v, x, 420, 0);
        else {
          box(c, x - 62, 333, 124, 173, 11, "#100c278a");
          text(c, "已用", x, 419, 25, "#9588b4");
        }
      });
      if (p < 1) {
        const v = hand.find((h) => h.id === used.at(-1))!;
        const x = 104 + hand.indexOf(v) * 158;
        card(
          c,
          v,
          x + (420 - x) * Math.min(1, p * 1.5),
          420 - 278 * Math.min(1, p * 1.5),
          0.3 * Math.sin(p * Math.PI),
        );
        if (p > 0.5) text(c, strength(v, k) + " 对 " + opponent, 420, 256, 31, "#fff5bb");
      }
    },
  };
}
mount(trials);
