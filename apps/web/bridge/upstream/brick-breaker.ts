import { integer, mountUpstream } from "./common";

declare const timerId: number, score: number, xDirection: number, yDirection: number;
declare const currentUserPossition: number[], currentBallPossition: number[];
declare const blocks: { bottomLeft: number[] }[];
declare function moveUser(e: { key: string }): void;
declare function moveBall(): void;

clearInterval(timerId);
let flying = false,
  frames = 0;
const lost = () => currentBallPossition[1] <= 0;
const finished = () => lost() || !blocks.length;
const control = mountUpstream({
  facts() {
    return {
      result: lost() ? "gameover" : !blocks.length ? "victory" : undefined,
      primary: ["击碎", score],
      secondary: ["余砖", String(blocks.length)],
      hint: finished()
        ? lost()
          ? "小球落下"
          : "砖块已清空"
        : flying
          ? "小球运动中 · 下落时重新决策"
          : "模型选择接球位置 · 等待期间小球静止",
    };
  },
  decision() {
    if (flying) return null;
    return {
      systemPrompt:
        '打砖块。坐标从左下角向右、向上增加。ball为球的左下角，[dx,dy]为每帧位移。球的x在0至530之间反弹，接球时球的x要严格落在挡板左端x与x+100之间，球下降到y=28时接触。预测落点，选挡板左端的目标x，范围10至450，步长20。只输出 {"action":"PADDLE","x":230,"reasoning":"简短理由"}。',
      fallback:{action:"PADDLE",x: Math.max(10, Math.min(450,Math.round(currentBallPossition[0]-40)))},
      state: {
        ball: currentBallPossition,
        velocity: [xDirection, yDirection],
        paddleX: currentUserPossition[0],
        bricks: blocks.map((b) => b.bottomLeft),
      },
    };
  },
  play({ action, x }) {
    if (action !== "PADDLE" || !integer(x, 10, 450) || flying) return null;
    const target = 10 + 20 * Math.round((x - 10) / 20);
    const delta = target - currentUserPossition[0];
    for (let n = 0; n < Math.abs(delta) / 20; n++) moveUser({ key: delta > 0 ? "ArrowRight" : "ArrowLeft" });
    flying = true;
    frames = 0;
    return "挡板左端移至 " + currentUserPossition[0];
  },
});
setInterval(() => {
  if (!control.isRunning() || document.hidden || !flying || finished()) return;
  const before = currentBallPossition[1];
  moveBall();
  // Ask once on approach, not on every frame of the descent.
  if ((before > 110 && currentBallPossition[1] <= 110 && yDirection < 0) || ++frames >= 380) flying = false;
}, 30);
