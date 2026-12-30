import type { Board } from "./duel";
import type { GameID } from "./duel-catalog";

type XY = [number, number];
type Bubble = {
  players: { xy: XY }[];
  bombs: [number, number, number, number, string][];
  map: string[];
  items: XY[];
  flames: XY[];
};

// Use public information only. Rank legal moves without peeking at the opponent's pending choice.
function bubbleMove(b: Bubble, side: number, ids: number[]) {
  const [px, py] = b.players[side].xy;
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, 0],
  ];
  const danger = (x: number, y: number) =>
    b.flames.some(([a, c]) => a === x && c === y) ||
    b.bombs.some(([a, c, r]) => {
      if ((a !== x && c !== y) || Math.abs(x - a) + Math.abs(y - c) > r) return false;
      const dx = Math.sign(x - a),
        dy = Math.sign(y - c);
      while (a !== x || c !== y) {
        a += dx;
        c += dy;
        if (b.map[c]?.[a] !== "0") return false;
      }
      return true;
    });
  const nearBox = dirs.slice(0, 4).some(([dx, dy]) => b.map[py + dy]?.[px + dx] === "2");
  const score = (id: number) => {
    const [dx, dy] = dirs[id % 5],
      x = px + dx,
      y = py + dy;
    const exits = dirs.slice(0, 4).filter(([u, v]) => b.map[y + v]?.[x + u] === "0" && !danger(x + u, y + v));
    const escape = exits.some(([u, v]) => x + u !== px && y + v !== py);
    const bonus = b.items.some(([a, c]) => a === x && c === y) ? 20 : 0;
    const bomb = id < 5 ? 0 : nearBox && escape && !b.bombs.length ? 8 : -25;
    return (danger(x, y) ? -100 : 0) + bonus + bomb + exits.length - (id % 5 === 4 ? 5 : 0);
  };
  return ids.reduce((best, id) => (score(id) > score(best) ? id : best));
}

export function localMove(game: GameID, board: Board, side: number) {
  const choices = board.options[side];
  const ids = Object.keys(choices).map(Number);
  if (ids.length <= 1) return ids[0];
  switch (game) {
    case "bubble":
      return bubbleMove(board.board as Bubble, side, ids);
    case "trails":
      return [1, 0, 2].find((id) => ids.includes(id) && !choices[id].includes("撞毁")) ?? ids[0];
    case "orbit":
      return ids.includes(16) ? 16 : ids[0];
    case "hockey": {
      const [x, , vx] = (board.board as { puck: number[] }).puck;
      const id = (side ? x > 600 : x < 600) ? 1 : (side ? vx > 0 : vx < 0) ? 6 : 0;
      return ids.includes(id) ? id : ids[0];
    }
  }
}
