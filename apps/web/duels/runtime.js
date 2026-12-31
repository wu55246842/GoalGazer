import { watchLanguage } from "../lib/frame-language";
// The opaque iframe owns the game clock. It never receives model settings or network access.
export function mount(create) {
  window.addEventListener("message", async function init(e) {
    if (e.source !== parent || e.data !== "duel:init" || !e.ports[0]) return;
    window.removeEventListener("message", init);
    const port = e.ports[0];
    const fail = () => port.postMessage({ error: true });
    try {
      let round = 1;
      let game;
      watchLanguage(() => game?.draw?.());
      game = await create(round);
      let nextFrame = 0;
      let turn = 0,
        busy = false,
        state;
      function present() {
        game.draw?.();
        state = game.snapshot();
        const { options, ...display } = state;
        port.postMessage({ turn, round, ...display });
      }
      port.onmessage = ({ data }) => {
        try {
          if (
            busy ||
            state.finished ||
            data.turn !== turn ||
            !Array.isArray(data.plans) ||
            data.plans.length !== 2 ||
            !data.plans.every((n) => Number.isInteger(n) && n >= 0 && n < (game.planCount ?? 4))
          )
            return fail();
          busy = true;
          if (!turn) game.start?.(data.opener === 1 ? 1 : 0);
          // Steering is a pure local simulation step. Inference never owns this clock.
          const moves = data.plans.map((plan, side) => game.steer(side, plan, turn));
          if (!moves.every((move, i) => Number.isInteger(move) && Object.hasOwn(state.options[i], move)))
            return fail();
          let frame = 0;
          const dt = game.frameMs ?? 1000 / 60;
          const now = performance.now();
          if (!nextFrame || nextFrame < now - 250) nextFrame = now;
          function tick() {
            try {
              // A delayed spectator replays all physics frames, omitting only redundant paints.
              do {
                game.advance(moves, frame++);
                nextFrame += dt;
              } while (
                frame < game.frames &&
                !game.finished &&
                (data.catchUp || nextFrame <= performance.now())
              );
              if (data.catchUp) nextFrame = performance.now();
              if (frame < game.frames && !game.finished) {
                game.draw?.();
                setTimeout(tick, Math.max(0, nextFrame - performance.now()));
              } else {
                busy = false;
                turn++;
                setTimeout(
                  async () => {
                    try {
                      // A double knockout starts a fresh arena. The shared clock, both
                      // commands and usage totals continue across the replay.
                      if (game.finished && game.snapshot().winner === -1) {
                        game = await create(++round, data.opener === 1 ? 1 : 0);
                        nextFrame = 0;
                      }
                      present();
                    } catch {
                      fail();
                    }
                  },
                  game.finished ? 0 : Math.max(0, nextFrame - performance.now()),
                );
              }
            } catch {
              fail();
            }
          }
          tick();
        } catch {
          fail();
        }
      };
      present();
    } catch {
      fail();
    }
  });
}

export const ids = ["blue", "pink"];
export const colors = ["#43e5ff", "#ff6296"];
export const xy = (p) => [Math.round(p.x), Math.round(p.y)];
export const winner = (scores) => (scores[0] === scores[1] ? -1 : Number(scores[0] < scores[1]));
export const ctx = document.querySelector("canvas")?.getContext("2d");
export function floor(step = 50) {
  const bg = ctx.createRadialGradient(600, 350, 10, 600, 350, 730);
  bg.addColorStop(0, "#172d50");
  bg.addColorStop(1, "#050d22");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 700);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#8fcaff14";
  ctx.beginPath();
  for (let x = 0; x <= 1200; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 700);
  }
  for (let y = 0; y <= 700; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(1200, y);
  }
  ctx.stroke();
}
export function stroke(color, width, ...points) {
  ctx.save();
  ctx.strokeStyle = ctx.shadowColor = color;
  ctx.lineWidth = width;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.shadowBlur = width * 2;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
  ctx.restore();
}
export function disc(x, y, r, color) {
  ctx.save();
  ctx.shadowColor = ctx.fillStyle = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
