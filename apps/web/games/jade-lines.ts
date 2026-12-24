import { mount, sky, dot, text, glow, type Brush, type Challenge } from "./rounds";
import { box, oval, shuffle } from "./paint";

const cells = Array.from({ length: 16 }, (_, i) => "ABCD"[i % 4] + (1 + Math.floor(i / 4)));
type Side = "青" | "白";
function flips(board: string[], i: number, side: Side) {
  const result: number[] = [];
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    let x = (i % 4) + dx,
      y = Math.floor(i / 4) + dy;
    const row: number[] = [];
    while (x >= 0 && x < 4 && y >= 0 && y < 4) {
      const j = y * 4 + x;
      if (!board[j]) break;
      if (board[j] === side) {
        result.push(...row);
        break;
      }
      row.push(j);
      x += dx;
      y += dy;
    }
  }
  return result;
}

function stone(c: Brush, x: number, y: number, green: boolean, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  oval(c, 0, 7, 39, 37, "#100f19a8");
  dot(c, 0, 1, 37, green ? "#064338" : "#837964");
  const g = c.createRadialGradient(-13, -21, 1, 0, 0, 42);
  g.addColorStop(0, green ? "#a4ffdc" : "#ffffff");
  g.addColorStop(0.38, green ? "#25c590" : "#fffcde");
  g.addColorStop(1, green ? "#03635a" : "#cbbb98");
  dot(c, 0, -4, 36, g);
  oval(c, -10, -26, 13, 5, "#ffffff70");
  c.restore();
}
function match(): Challenge {
  const board: string[] = cells.map((_, i) => ([5, 10].includes(i) ? "青" : [6, 9].includes(i) ? "白" : ""));
  const gold = shuffle([0, 3, 12, 15]).slice(0, 2);
  const value = (i: number) => (gold.includes(i) ? 2 : 1);
  const points = (side: Side) => board.reduce((n, v, i) => n + (v === side ? value(i) : 0), 0);
  let mine = -1,
    theirs = -1,
    changed: number[] = [],
    replied: number[] = [];
  let prior: string[] = [],
    interim: string[] = [];
  function options(side: Side) {
    return cells.flatMap((cell, i) => {
      if (board[i]) return [];
      const take = flips(board, i, side);
      return [{ cell, i, take, gain: value(i) + take.reduce((v, j) => v + 2 * value(j), 0) }];
    });
  }
  function place(side: Side, move: ReturnType<typeof options>[number]) {
    board[move.i] = side;
    move.take.forEach((i) => (board[i] = side));
  }
  return {
    title: "玉石弈境",
    english: "JADE LINES",
    accent: "#89e9be",
    limit: 6,
    goal: "青方先手。横竖夹住即可翻子，金框角落计双分。填满棋盘后高分方胜。",
    rules:
      "你执青，每次在任意空格落子，横竖方向被己方两子夹住的连续敌子自动翻色，不含斜线。随后白方选择令自身分差增加最多的格子，平分按行从上至下、行内从左至右优先。gold每格2分，其他1分。最终青分严格高于白分获胜。gain是本次落子带来的分差增量，留意白方反击。",
    stats: () => ["青方", points("青"), 18, "白方", points("白")],
    state: () => ({
      board: Object.fromEntries(cells.map((v, i) => [v, board[i] || "空"])),
      gold: gold.map((i) => cells[i]),
      gain: Object.fromEntries(options("青").map((o) => [o.cell, o.gain])),
    }),
    choices: () => options("青").map(({ cell }) => ({ action: "PLACE", cell })),
    play({ cell }) {
      prior = board.slice();
      const move = options("青").find((v) => v.cell === cell)!;
      mine = move.i;
      changed = move.take;
      place("青", move);
      interim = board.slice();
      const reply = options("白").sort((a, b) => b.gain - a.gain)[0];
      theirs = reply.i;
      replied = reply.take;
      place("白", reply);
      return (
        "青 " + cell + " 翻 " + changed.length + " 子 · 白 " + reply.cell + " 翻 " + replied.length + " 子"
      );
    },
    won: () => board.every(Boolean) && points("青") > points("白"),
    score: () => Math.max(0, points("青") - 2) * 50,
    draw(c, t, p) {
      sky(c, "#102c36", "#102020");
      glow(c, 392, 236, 416, "#477457");
      for (let i = 0; i < 130; i++)
        oval(
          c,
          420 + 414 * Math.sin(i * 47),
          270 + 263 * Math.cos(i * 63 + 0.03 * t),
          (i % 7) + 3,
          2,
          "#9acb8e22",
        );
      box(c, 198, 51, 445, 456, 22, "#542e24");
      box(c, 198, 44, 445, 450, 22, "#d49857");
      box(c, 206, 52, 429, 434, 16, "#79422f");
      const view = p < 0.25 ? prior : p < 0.75 ? interim : board;
      cells.forEach((v, i) => {
        const x = 264 + (i % 4) * 104,
          y = 113 + Math.floor(i / 4) * 104;
        box(c, x - 50, y - 50, 100, 100, 9, gold.includes(i) ? "#fff167" : "#bd7642");
        box(c, x - 45, y - 45, 90, 90, 6, gold.includes(i) ? "#bf8335" : "#e5a464");
        if (i < 4) text(c, v[0], x, 23, 25, "#ffe7b6");
        if (i % 4 === 0) text(c, v[1], 176, y, 25, "#ffe7b6");
        if (gold.includes(i)) text(c, "×2", x, y, 29, "#fff3a8");
        if (view[i]) {
          const a =
            i === mine || changed.includes(i) ? 0.25 : i === theirs || replied.includes(i) ? 0.75 : -1;
          const scale = Math.min(1, Math.abs(p - a) * 5);
          stone(c, x, y, view[i] === "青", scale);
          if (i === theirs && p > 0.75) dot(c, x, y, 7, "#be4e36");
        }
      });
      for (const [i, x] of [81, 747].entries()) {
        stone(c, x, 190, !i, 1.07);
        text(c, i ? "白方" : "青方", x, 272, 28, "#ffedc3");
        text(c, String(points(i ? "白" : "青")), x, 327, 42, i ? "#fffde8" : "#84efc5");
      }
      text(c, "金框双分   ·   红点为白方上一步", 420, 523, 23, "#f7deb5");
    },
  };
}
mount(match);
