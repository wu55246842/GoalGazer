import Game from "upstream/game.js";
import { mount, ids, colors, ctx, disc, floor, winner, stroke } from "./runtime";

mount((round, opener) => {
  const game = new Game();
  const players = ids.map((id, i) => {
    game.addPlayer({ id, emit() {} }, id);
    return Object.assign(game.players[id], {
      x: 1100 + i * 800,
      // A mirrored head-on shootout otherwise ties forever. Alternate first fire
      // in extra rounds, starting with the shared random draw.
      fireCooldown: round > 1 && i !== (round + opener) % 2 ? 0.13 : 0,
      y: 1500 + (round === 1 ? 0 : ((round * 151) % 600) - 300),

      direction: i ? -Math.PI / 2 : Math.PI / 2,
    });
  });
  let hp = 200,
    idleFrames = 0;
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
    frames: 15,
    steer(side, plan, step) {
      const me = players[side],
        other = players[1 - side];
      const x = other.x - me.x,
        y = other.y - me.y,
        d = Math.hypot(x, y);
      const aim = Math.round((Math.atan2(x, -y) * 8) / Math.PI);
      const sign = (Math.floor(step / 6) + side) % 2 ? 1 : -1;
      const nearWall = Math.min(me.x, me.y, 3000 - me.x, 3000 - me.y) < 140;
      if (nearWall) return (Math.round((Math.atan2(1500 - me.x, me.y - 1500) * 8) / Math.PI) + 16) % 16;
      // Break endless evasive orbits by closing for a shot when neither ship hits.
      if (idleFrames > 720 && (side === round % 2 || idleFrames > 840)) return 16;
      if (plan === 1) return 16;
      if (plan === 3 && d < 680 && step % 3 !== 0) return (aim + 24) % 16;
      if (
        plan === 2 &&
        game.bullets.some((b) => b.parentID !== me.id && Math.hypot(b.x - me.x, b.y - me.y) < 390)
      )
        return (aim + sign * 4 + 16) % 16;
      if ((step + side) % 3 === 0 || d > 950) return 16;
      return (aim + sign * (plan === 0 ? 4 : 2) + 16) % 16;
    },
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
      const remaining = players[0].hp + players[1].hp;
      idleFrames = remaining === hp ? idleFrames + 1 : 0;
      hp = remaining;
    },
    snapshot() {
      const scores = players.map((p) => p.hp);
      return {
        hints: players.map(
          (p, i) =>
            "敌距" +
            Math.round(Math.hypot(p.x - players[1 - i].x, p.y - players[1 - i].y)) +
            " 附近敌弹" +
            game.bullets.filter((b) => b.parentID !== p.id && Math.hypot(b.x - p.x, b.y - p.y) < 500).length +
            " 距墙" +
            Math.round(Math.min(p.x, p.y, 3000 - p.x, 3000 - p.y)),
        ),
        options: [headings, headings],
        scores,
        finished: this.finished,
        winner: scores.every((score) => score <= 0) ? -1 : winner(scores),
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
