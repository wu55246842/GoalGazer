import { createCorsair } from "../duels/corsair-sim.mjs";
import { createApex } from "../duels/apex-sim.mjs";
import assert from "node:assert/strict";
import { createFrontline } from "../duels/frontline-sim.mjs";
import { createStrike } from "../duels/strike-sim.mjs";

// Compare matches after swapping tactics, including the order of subsequent
// changes, and reflecting the starting initiative. No browser or API keys.
function play(create, a, b, seed, change) {
  let game = create(1, seed);
  game.start(seed);
  let round = 1;
  // Test watchdog only. Live matches have no clock or turn limit.
  for (let turn = 0; turn < 700; turn++) {
    const cycle = change ? Math.floor(turn / 30) : 0;
    const pair = [(a + 5 * cycle) % 12, (b + 7 * cycle) % 12];
    if (seed) pair.reverse();
    const moves = pair.map((plan, side) => game.steer(side, plan, turn));
    for (let frame = 0; frame < game.frames && !game.finished; frame++) game.advance(moves, frame);
    if (game.cars) {
      for (const p of game.cars)
        assert(p.s >= 0 && Math.abs(p.offset) <= 41 && p.nitro >= 0 && p.nitro <= 100);
    } else if (game.ships) {
      for (const p of game.ships) assert(p.hp >= 0 && p.hp <= 100 && Number.isFinite(p.x + p.y));
      if (game.treasure.owner >= 0) assert(game.ships[game.treasure.owner].hp > 0);
    } else if (game.teams) {
      for (const t of game.teams) assert(t.funds >= 0 && t.hp >= 0 && t.hp <= 1000);
      for (const u of game.units) assert(Number.isFinite(u.x + u.y) && u.hp > 0);
    } else {
      const [l, r] = game.fighters;
      assert(l.x >= 93 && r.x <= 1107 && r.x - l.x >= 106);
      for (const p of game.fighters) assert(p.hp >= 0 && p.hp <= 100 && p.energy >= 0 && p.energy <= 100);
    }
    if (!game.finished) continue;
    const { scores, winner } = game.snapshot();
    if (winner === -1) {
      game = create(++round, seed);
      continue;
    }
    assert(scores[winner] > scores[1 - winner]);
    if (game.teams) assert.equal(scores[1 - winner], 0);
    else assert.equal(scores[winner], game.fighters ? 2 : 3);
    return { scores: seed ? [...scores].reverse() : scores, turns: turn + 1, round };
  }
  assert.fail(`${create.name} did not resolve ${a} vs ${b}, seed ${seed}, change ${change}`);
}

for (const create of [createFrontline, createStrike, createApex, createCorsair]) {
  for (const change of [false, true]) {
    const times = [];
    const wins = Array(12).fill(0);
    let openerWins = 0;
    for (let a = 0; a < 12; a++) {
      for (let b = 0; b < 12; b++) {
        const match = play(create, a, b, 0, change);
        const mirror = play(create, a, b, 1, change);
        assert.deepEqual(match, mirror, `${create.name} mirror mismatch ${a} vs ${b}, change ${change}`);
        times.push(match.turns / 5);
        const left = match.scores[0] > match.scores[1];
        wins[left ? a : b]++;
        if (left) openerWins++;
      }
    }
    // Each strategy appears in 24 seats. Check for hard locks, unbeatable
    // defaults, and an excessive dependence on the starting grid or wind.
    if (!change && (create === createApex || create === createCorsair)) {
      assert(
        wins.every((count) => count > 0 && count < 24),
        create.name + " strategy range " + wins,
      );
      assert(
        Math.abs(openerWins - times.length / 2) < times.length * 0.15,
        create.name + " starting bias " + openerWins,
      );
    }
    times.sort((a, b) => a - b);
    console.log(
      create.name,
      change ? "rotating" : "fixed",
      times.length * 2,
      "matches, seconds (min/median/max)",
      times[0],
      times[72],
      times.at(-1),
    );
  }
}
