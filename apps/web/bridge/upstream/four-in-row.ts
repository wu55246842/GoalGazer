import { integer, mountUpstream } from "./common";

declare const Game: { board: (0 | "red" | "black")[][]; currentPlayer: "red" | "black" };
const ended = () => document.querySelector("#play-again")!.classList.contains("show");
const draw = () => document.querySelector(".secondary") === null && !document.querySelector("#prefix");
const side = () => (Game.currentPlayer === "black" ? "黑方" : "红方");
const empty = () => Game.board.flat().filter((v) => !v).length;
const outcome = () => (draw() ? "和局" : side() + "四子连线获胜");
mountUpstream({
  toggleSelector: "#play-again-btn",
  facts() {
    return {
      result: ended() ? "victory" : undefined,
      primary: ["已落子", 42 - empty()],
      secondary: ["对弈", ended() ? outcome() : side() + "落子"],
      hint: ended() ? outcome() : "同一个模型轮流执黑、红两方 · 当前" + side() + "落子",
    };
  },
  decision() {
    const columns = Game.board[0].flatMap((v, i) => (v ? [] : [i + 1]));
    return {
      systemPrompt:
        '你正执当前颜色，对手由下一手的模型独立控制。棋盘从上到下，0为空。选择一列，棋子落到最低空位。横、竖或斜线先连四子获胜。优先立即获胜，其次封堵对方。只输出 JSON {"action":"DROP","column":4,"reasoning":"简短理由"}，列号为1至7的整数。',
      fallback:{action:"DROP",column:[...columns].sort((a,b)=>Math.abs(a-4)-Math.abs(b-4))[0]},
      state: { side: Game.currentPlayer, board: Game.board, columns },
    };
  },
  play({ action, column }) {
    if (ended() || action !== "DROP" || !integer(column, 1, 7) || Game.board[0][column - 1]) return null;
    const name = side();
    document.querySelectorAll<HTMLButtonElement>("#board tr:first-child button")[column - 1].click();
    return name + "落在第 " + column + " 列" + (ended() ? " · " + outcome() : "");
  },
});
