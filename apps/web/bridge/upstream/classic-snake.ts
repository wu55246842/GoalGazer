import { integer, mountUpstream } from "./common";

declare const gameStart: HTMLButtonElement, gameArea: HTMLCanvasElement;
declare const gameAreaContext: CanvasRenderingContext2D;
declare const timer: number,
  snake: { x: number; y: number }[],
  snakeFood: { x: number; y: number },
  playerScore: number,
  speedSize: number;
declare const snakeDirection: string;
declare function createGameArea(): void;
declare function createSquare(x: number, y: number): void;
declare function changeDirection(event: { which: number }): void;

gameStart.click();
clearInterval(timer);
gameAreaContext.strokeRect(0, 0, gameArea.width, gameArea.height);
for (const p of [...snake, snakeFood]) createSquare(p.x, p.y);
const keys = new Map([
  ["left", 37],
  ["up", 38],
  ["right", 39],
  ["down", 40],
]);
let left = 0;
const lost = () => !gameStart.disabled;
const control = mountUpstream({
  toggleSelector: "#gameStart",
  facts() {
    return {
      result: lost() ? "gameover" : undefined,
      primary: ["得分", playerScore],
      secondary: ["长度", String(snake.length)],
      hint: lost()
        ? "碰撞结束 · 得分 " + playerScore
        : left
          ? "沿 " + snakeDirection + " 前进 · 剩余 " + left + " 步"
          : "每次规划一段直线，吃到食物后重新决策。",
    };
  },
  snapshot: () => gameArea.toDataURL("image/jpeg", 0.8),
  decision() {
    if (left) return null;
    return {
      systemPrompt:
        '贪吃蛇。左上为(0,0)，x向右0到19，y向下0到29。snake首项是头，撞边或身体会输，不能反向。选方向并走1至12步直线，碰到食物会提前停止。尽快吃食并避免碰撞。只输出 {"action":"STEER","direction":"right","steps":3,"reasoning":"简短理由"}。',
      fallback:(()=>{
        const candidates=[...keys].filter(([,code])=>Math.abs(keys.get(snakeDirection)!-code)!==2)
          .map(([direction,code])=>{
            const x=snake[0].x+Number(code===39)-Number(code===37);
            const y=snake[0].y+Number(code===40)-Number(code===38);
            const blocked=x<0||x>=20||y<0||y>=30||snake.some(p=>p.x===x&&p.y===y);
            return {direction,score:(blocked?100:0)+Math.abs(x-snakeFood.x)+Math.abs(y-snakeFood.y)};
          });
        return {action:"STEER",direction:candidates.sort((a,b)=>a.score-b.score)[0].direction,steps:1};
      })(),
      state: {
        snake,
        food: snakeFood,
        direction: snakeDirection,
        allowed: [...keys]
          .filter(([, code]) => Math.abs(keys.get(snakeDirection)! - code) !== 2)
          .map(([d]) => d),
      },
    };
  },
  play({ action, direction, steps }) {
    if (action !== "STEER" || typeof direction !== "string" || !integer(steps, 1, 12) || left) return null;
    const code = keys.get(direction);
    if (!code || Math.abs(code - keys.get(snakeDirection)!) === 2) return null;
    changeDirection({ which: code });
    left = steps;
    return "方向 " + direction + " · 计划 " + steps + " 步";
  },
});
setInterval(() => {
  if (!left || lost() || !control.isRunning() || document.hidden) return;
  const score = playerScore;
  createGameArea();
  left = score === playerScore ? left - 1 : 0;
}, 500 / speedSize);
