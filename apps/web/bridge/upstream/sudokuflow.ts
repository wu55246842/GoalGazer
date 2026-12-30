import { integer, mountUpstream } from "./common";

// This adapter runs in the upstream closure. Never export the solution, call
// its solver, or use hint values. Candidates derive only from the visible grid.
declare const state: { board: number[]; fixed: boolean[]; mistakes: number; gameActive: boolean };
declare function selectCell(index: number): void;
declare function setCellValue(digit: number): void;
declare function eraseCell(): void;
declare function getCandidates(board: number[], index: number): number[];
declare function getConflictingCells(): number[];
declare function pauseTimer(): void;
declare function startTimer(): void;
declare function stopTimer(): void;
declare function resumeTimer(): void;

stopTimer();
mountUpstream({
  toggleSelector: "#pause-btn, #resume-btn, #pause-overlay button, #completion-modal button",
  pause: pauseTimer,
  resume() {
    resumeTimer();
    startTimer();
  },
  facts() {
    const count = state.board.filter(Boolean).length;
    return {
      result: state.gameActive ? undefined : "victory",
      primary: ["已填格", count],
      secondary: ["冲突", String(getConflictingCells().length)],
      hint: state.gameActive
        ? "经典数独 · 原版中等难度 · 每次最多填写九格"
        : "数独完成 · " + state.mistakes + " 次失误",
    };
  },
  decision() {
    return {
      systemPrompt:
        '完成经典数独。每行、列、3×3宫必须恰好各含1至9。行列均从1起，0为空。candidates 为根据公开盘面推导的 [行,列,候选数组]。优先填写唯一候选或隐藏单数，必要时修改 editable 中已填的错误数字。只输出 {"action":"FILL","edits":[[行,列,数字]],"reasoning":"简短理由"}，每次1至9组，不确定时少填，数字0表示擦除。',
      fallback:(()=>{
        const options=state.board.flatMap((v,i)=>v?[]:[{i,values:getCandidates(state.board,i)}])
          .filter(o=>o.values.length).sort((a,b)=>a.values.length-b.values.length);
        const i=options[0]?.i??state.board.findIndex((v,i)=>v&&!state.fixed[i]);
        return {action:"FILL", edits:[[Math.floor(i/9)+1,i%9+1,options[0]?.values[0]??0]]};
      })(),
      state: {
        board: Array.from({ length: 9 }, (_, i) => state.board.slice(i * 9, i * 9 + 9)),
        candidates: state.board.flatMap((v, i) =>
          v ? [] : [[Math.floor(i / 9) + 1, (i % 9) + 1, getCandidates(state.board, i)]],
        ),
        editable: state.board.flatMap((v, i) =>
          !v || state.fixed[i] ? [] : [[Math.floor(i / 9) + 1, (i % 9) + 1]],
        ),
        conflicts: getConflictingCells().map((i) => [Math.floor(i / 9) + 1, (i % 9) + 1]),
      },
    };
  },
  play({ action, edits }) {
    if (action !== "FILL" || !Array.isArray(edits) || !edits.length || edits.length > 9) return null;
    const batch = new Map<number, number>();
    for (const edit of edits) {
      if (!Array.isArray(edit) || edit.length !== 3) return null;
      const [r, c, n] = edit;
      if (!integer(r, 1, 9) || !integer(c, 1, 9) || !integer(n, 0, 9)) return null;
      const i = (r - 1) * 9 + c - 1;
      if (state.fixed[i] || batch.has(i) || state.board[i] === n) return null;
      batch.set(i, n);
    }
    let applied = 0;
    for (const [i, n] of batch) {
      if (!state.gameActive) break;
      selectCell(i);
      if (n === 0) eraseCell();
      else setCellValue(n);
      applied++;
    }
    return "更新 " + applied + " 格 · 剩余 " + state.board.filter((v) => !v).length + " 格";
  },
});
