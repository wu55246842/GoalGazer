// The opaque iframe owns the game clock. It never receives model settings or network access.
export function mount(create) {
  window.addEventListener("message", async function init(e) {
    if (e.source !== parent || e.data !== "duel:init" || !e.ports[0]) return;
    window.removeEventListener("message", init);
    const port = e.ports[0];
    const fail = () => port.postMessage({ error: true });
    try {
      const game = await create();
      let turn = 0,
        busy = false,
        state;
      function present() {
        game.draw?.();
        state = game.snapshot();
        port.postMessage({ turn, ...state });
      }
      port.onmessage = ({ data }) => {
        if (
          busy ||
          state.finished ||
          data.turn !== turn ||
          !Array.isArray(data.moves) ||
          data.moves.length !== 2 ||
          !data.moves.every((move, i) => Number.isInteger(move) && Object.hasOwn(state.options[i], move))
        )
          return fail();
        busy = true;
        let frame = 0;
        function tick() {
          try {
            game.advance(data.moves, frame++);
            if (frame < game.frames && !game.finished) {
              game.draw?.();
              setTimeout(tick, 16);
            } else {
              busy = false;
              turn++;
              present();
            }
          } catch {
            fail();
          }
        }
        tick();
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
