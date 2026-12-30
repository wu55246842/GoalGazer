import { integer, mountUpstream } from "./common";

interface Cell extends HTMLButtonElement {
  isMasked: boolean;
  isFlagged: boolean;
  mine_count?: number;
}
declare const game: {
  rows: number;
  cols: number;
  number_of_bombs: number;
  result?: "lost" | "won";
  timer: number | false;
  startTime: Date;
  startTimer(): void;
};
const cells = () => Array.from(document.querySelectorAll<Cell>("#map .cell"));
let elapsed = 0;
const value = (c: Cell) => (c.isMasked ? (c.isFlagged ? "F" : "?") : c.mine_count);
mountUpstream({
  toggleSelector: ".js-new-game",
  facts() {
    const all = cells(),
      flags = all.filter((c) => c.isFlagged).length;
    return {
      result: game.result === "lost" ? "gameover" : game.result === "won" ? "victory" : undefined,
      primary: ["已标记", flags],
      secondary: ["雷数", String(game.number_of_bombs)],
      hint:
        game.result === "lost"
          ? "踩雷 · 本局结束"
          : game.result === "won"
            ? "所有安全格已揭开"
            : "根据相邻八格的数字排雷，未知格保持隐藏。",
    };
  },
  pause() {
    if (game.timer) {
      clearInterval(game.timer);
      game.timer = false;
      elapsed = Date.now() - game.startTime.getTime();
    }
  },
  resume() {
    if (game.startTime && !game.timer) {
      game.startTimer();
      game.startTime = new Date(Date.now() - elapsed);
    }
  },
  decision() {
    const all = cells();
    return {
      systemPrompt:
        '扫雷。board从上到下，行列均从1开始。? 未知，F 标记，数字表示八邻域雷数。首步必须 OPEN。揭开所有安全格就赢。OPEN 仅用于未标记的隐藏格，FLAG 标记或取消标记。只输出 {"action":"OPEN","row":5,"col":5,"reasoning":"简短理由"}。',
      fallback: (() => {
        const unknown=all.findIndex(c=>value(c)==="?");
        const i=unknown>=0?unknown:all.findIndex(c=>value(c)==="F");
        return {action:unknown>=0?"OPEN":"FLAG",row:1+Math.floor(i/game.cols),col:1+i%game.cols};
      })(),
      state: {
        bombs: game.number_of_bombs,
        board: Array.from({ length: game.rows }, (_, i) =>
          all.slice(i * game.cols, (i + 1) * game.cols).map(value),
        ),
      },
    };
  },
  play({ action, row, col }) {
    if (!integer(row, 1, game.rows) || !integer(col, 1, game.cols) || game.result) return null;
    const c = cells()[(row - 1) * game.cols + col - 1];
    if (!c.isMasked) return null;
    let description;
    if (action === "OPEN" && !c.isFlagged) {
      c.dispatchEvent(new MouseEvent("click", { bubbles: true, view: window }));
      description = "揭开";
    } else if (action === "FLAG" && game.startTime) {
      c.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      description = c.isFlagged ? "标记" : "取消标记";
    } else return null;
    return description + "第 " + row + " 行第 " + col + " 列";
  },
});
