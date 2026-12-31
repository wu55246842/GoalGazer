import { mission, ids } from "./missions.mjs";
import assert from "node:assert/strict";
// Replay public legal moves on a fresh board. Never imported by a game.
export function replay(id, seq) {
  const m = mission(id);
  for (const j of seq) {
    const o = m.choices().find((o) => (o.id ?? o.from + "-" + o.to) == j);
    if (!o) throw Error(id + " " + j + " " + seq);
    m.play(o);
  }
  return m;
}
import solutions from "./solutions.json" with { type: "json" };
for (const id of ids) {
  const seq = solutions[id].split(",");
  const m = replay(id, seq);
  assert(m.s.won, id);
  assert.equal(m.choices().length, 0, id);
  console.log(id, seq.length, "moves");
}
