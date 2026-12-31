import { arena, ids } from "./arena.mjs";
import assert from "node:assert/strict";
export function run(id, j, trace = false) {
  const game = arena(id, 1, j % 2);
  game.start(j % 2);
  let log = [];
  let t = 0;
  for (; t < 18000 && !game.finished; t++) {
    const turn = Math.floor(t / 360);
    const plans =
      j < 12 ? [j, j] : j < 24 ? [j % 12, (j * 5 + 1) % 12] : [(turn * 7 + j) % 12, (turn * 5 + 2 * j) % 12];
    game.advance(plans);
    if (!(t % 60)) {
      const r = game.snapshot();
      assert(r.scores.every(Number.isFinite));
      if (trace) log.push([t, r.scores, r.stats]);
    }
  }
  if (trace) console.log(log.slice(-3));
  return [game.snapshot().winner, Math.ceil(t / 60)];
}
if (process.argv[1]?.endsWith("verify.mjs")) {
  let bad = 0;
  for (const id of ids) {
    let wins = [0, 0],
      loss = [],
      t = [];
    for (let i = 0; i < 36; i++) {
      const [w, d] = run(id, i);
      if (w < 0) loss.push(i);
      else {
        wins[w]++;
        t.push(d);
      }
    }
    for (let i = 0; i < 288; i++) {
      const g = arena(id);
      const before = g.snapshot().hints;
      g.start(i % 2);
      if (g.s.def.group === 1) assert.deepEqual(g.snapshot().hints, before);
      const moves = [(i >> 1) % 12, Math.floor(i / 24)];
      for (let j = 0; j < 18000 && !g.finished; j++) g.advance(moves);
      assert(g.finished, id + " stalled " + i);
      assert([0, 1].includes(g.snapshot().winner));
      if (g.s.def.group === 1 && !(i % 2)) {
        const mirror = arena(id);
        mirror.start(1);
        const flipped = [moves[1], moves[0]];
        for (let j = 0; j < 18000 && !mirror.finished; j++) mirror.advance(flipped);
        assert.equal(mirror.s.winner, 1 - g.s.winner, id + " asymmetric deal " + i);
      }
    }
    assert.deepEqual(run(id, 26), run(id, 26));
    if (loss.length || !wins.every(Boolean)) bad++;
    console.log(
      id,
      wins.join("/"),
      Math.min(...t),
      Math.round(t.reduce((a, b) => a + b, 0) / t.length),
      Math.max(...t),
      loss.length ? loss.join(",") : "",
    );
  }
  process.exitCode = Number(bad > 0);
}
