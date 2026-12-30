import Game from "upstream/game.js";
import { mount, ids, xy, colors, ctx, disc, floor, winner, stroke } from "./runtime";

mount(() => {
  const game = new Game();
  const players = ids.map((id, i) => {
    game.addPlayer({ id, emit() {} }, id);
    return Object.assign(game.players[id], {
      x: 1100 + i * 800,
      y: 1500,
      direction: i ? -Math.PI / 2 : Math.PI / 2,
    });
  });
  const headings = [
    "北",
    "东北偏北",
    "东北",
    "东北偏东",
    "东",
    "东南偏东",
    "东南",
    "东南偏南",
    "南",
    "西南偏南",
    "西南",
    "西南偏西",
    "西",
    "西北偏西",
    "西北",
    "西北偏北",
    "追瞄",
  ];
  return {
    frames: 30,
    get finished() {
      return players.some((p) => p.hp <= 0);
    },
    advance(moves) {
      players.forEach((p, i) => {
        const target = players[1 - i];
        game.handleInput(
          p,
          moves[i] === 16 ? Math.atan2(target.x - p.x, p.y - target.y) : (moves[i] * Math.PI) / 8,
        );
      });
      game.update();
    },
    snapshot() {
      const scores = players.map((p) => p.hp);
      return {
        rules:
          "3000方形地图，右下为正，每回合沿选定方向飞行200，自动射击两次，每发10伤害，弹速是机速2倍。16为持续追瞄对方，其余为固定方向。剩余生命高者胜。",
        board: {
          players: players.map(xy),
          bullets: game.bullets.map((b) => [b.parentID, ...xy(b), Math.round((b.direction * 180) / Math.PI)]),
        },
        options: [headings, headings],
        scores,
        finished: this.finished,
        winner: winner(scores),
      };
    },
    draw() {
      floor();
      const [a, b] = players;
      const z = Math.min(1.3, 1050 / (Math.abs(a.x - b.x) + 130), 580 / (Math.abs(a.y - b.y) + 130));
      const at = (p) => [600 + (p.x - (a.x + b.x) / 2) * z, 350 + (p.y - (a.y + b.y) / 2) * z];
      ctx.strokeStyle = "#97b2ff";
      ctx.lineWidth = 4;
      ctx.strokeRect(...at({ x: 0, y: 0 }), 3000 * z, 3000 * z);
      for (const ball of game.bullets) disc(...at(ball), 6, colors[ids.indexOf(ball.parentID)]);
      players.forEach((p, i) => {
        const [x, y] = at(p);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.direction);
        ctx.scale(Math.max(0.7, z), Math.max(0.7, z));
        ctx.fillStyle = "#102448";
        stroke(colors[i], 5, [-21, 20], [0, -27], [21, 20], [0, 12], [-21, 20]);
        ctx.fill();
        disc(0, 1, 6, "white");
        stroke(colors[i], 4, [0, 21], [0, 37]);
        ctx.restore();
        stroke("#253251", 6, [x - 40, y - 52], [x + 40, y - 52]);
        stroke(colors[i], 6, [x - 40, y - 52], [x - 40 + 0.8 * p.hp, y - 52]);
      });
    },
  };
});
