import games from "./versus.json" with { type: "json" };
import { fight, cards, command } from "./tactics.mjs";
import { guns, flight, sport } from "./physics.mjs";

export const ids = Object.keys(games);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const dist = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
export const mix = (a, b, t) => a + (b - a) * t;
export function random(seed) {
  let s = seed | 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
export function arena(id, round = 1, opener = 0) {
  const idx = ids.indexOf(id),
    def = games[id],
    k = idx % 5;
  const rng = random((idx + 7) * 831731 + round * 7877);
  const s = {
    id,
    idx,
    def,
    k,
    t: 0,
    first: opener,
    fx: [],
    scores: [0, 0],
    winner: -1,
    plans: [0, 0],
    rng,
    note: "",
    noteTime: 0,
    freeze: 0,
    event(x, y, color, msg = "", size = 1) {
      this.fx.push({ x, y, color, msg, size, t: this.t });
      if (msg) {
        this.note = msg;
        this.noteTime = this.t;
      }
    },
    end(i) {
      if (this.winner === -1) this.winner = i;
    },
    point(i, n, limit) {
      this.scores[i] += n;
      if (this.scores[i] >= limit) this.end(i);
    },
  };
  const logic = [fight, cards, command, guns, flight, sport][def.group](s);
  return {
    s,
    planCount: 12,
    frames: 12,
    get finished() {
      return s.winner !== -1;
    },
    start(side) {
      s.first = side;
      if (side && def.group !== 1) rng();
      logic.start?.(side);
    },
    steer(i, plan) {
      return plan;
    },
    advance(moves) {
      if (this.finished) return;
      s.t++;
      s.plans = moves;
      s.fx = s.fx.filter((e) => s.t - e.t < 49);
      if (s.freeze > 0) {
        s.freeze--;
        return;
      }
      logic.step(
        moves.map((n) => n % 4),
        moves.map((n) => Math.floor(n / 4)),
      );
    },
    snapshot() {
      const stats = [0, 1].map(logic.stats);
      return {
        scores: s.scores.map((x) => Math.max(0, Math.round(x))),
        finished: this.finished,
        winner: s.winner,
        stats,
        situation: s.t - s.noteTime < 90 ? s.note : "",
        hints: [0, 1].map((i) => logic.hint(i)),
        options: [options, options],
      };
    },
  };
}
const options = Array.from({ length: 12 }, (_, i) => i);
