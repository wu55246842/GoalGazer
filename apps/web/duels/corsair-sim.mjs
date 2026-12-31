// One treasure, two home ports. All steering and combat use a fixed 60 Hz step.
export const port = (i) => (i ? 1086 : 114);
const plans = Array.from({ length: 12 }, (_, i) => i);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const fixed = (x) => (Math.sign(x) * Math.round(Math.abs(x) * 1024)) / 1024;
const wind = [1, -1, -1, 1, 1, -1];
function vessel(i) {
  return {
    i,
    x: port(i),
    y: 350,
    vx: 0,
    vy: 0,
    hp: 100,
    wait: 0,
    slow: 0,
    shield: 0,
    reload: 0,
    ram: 0,
    surge: 0,
    flash: 0,
    hits: 0,
    sunk: 0,
    wake: [],
    style: 0,
  };
}
export function createCorsair() {
  const lanes = [
    { x: 318, y: 242 },
    { x: 882, y: 458 },
  ];
  const ships = [vessel(0), vessel(1)],
    scores = [0, 0],
    treasure = { x: 600, y: 350, owner: -1, drops: 0 },
    shots = [],
    bursts = [];
  let frame = 0,
    leg = 0,
    pause = 0,
    first = 0,
    notice = "",
    until = 0;
  const home = (i) => ({ x: port(i), y: 350 });
  function announce(s) {
    notice = s;
    until = frame + 60;
  }
  function reset() {
    // A short launch advantage offsets the opening wind.
    const priority = (leg + first + 1) % 2;
    for (const p of ships)
      Object.assign(p, vessel(p.i), {
        hits: p.hits,
        sunk: p.sunk,
        reload: p.i === priority ? 0 : 12,
        wait: p.i === priority ? 0 : 14,
      });
    shots.length = bursts.length = 0;
    for (const [i, lane] of lanes.entries()) {
      lane.y = 350 + ((i + leg + first) % 2 ? 106 : -106);
      lane.cooldown = 0;
    }
    Object.assign(treasure, { x: 600, y: [350, 192, 509, 438, 243][leg], owner: -1, drops: 0 });
  }
  function sail(p, q, plan) {
    const mode = plan % 4;
    p.style = Math.floor(plan / 4);
    if (p.wait) {
      if (!--p.wait && !p.hp) Object.assign(p, vessel(p.i), { shield: 50, hits: p.hits, sunk: p.sunk });
      return;
    }
    for (const k of ["slow", "shield", "ram", "surge", "reload", "flash"]) if (p[k]) p[k]--;
    const carrying = treasure.owner === p.i;
    const free = treasure.owner < 0;
    const d = dist(p, q),
      dir = p.i ? -1 : 1;
    let aim = carrying ? home(p.i) : free ? treasure : q;
    const range = dist(p, aim);
    let tx = aim.x,
      ty = aim.y;
    // Cut across the return route, or attack the rival on the approach.
    if (!carrying && !free && range > 100) {
      tx += clamp(q.vx * 34, -82, 82);
      ty += clamp(q.vy * 34, -82, 82);
    }
    if (!carrying && free && mode === 3 && q.hp && d < 302 && frame % 380 < 270 && range > 72) {
      tx = q.x;
      ty = q.y;
    }
    if (mode === 1 && d < 400 && range > 185 && q.hp) {
      ty += clamp((p.y - q.y) * 1.3, -75, 75) + (p.y >= q.y ? 73 : -73);
    }
    if (mode === 2 && !carrying && d < 215 && range > 180 && q.hp && frame % 240 < 110) {
      tx -= dir * 124;
      ty += p.y < 350 ? 99 : -99;
    }
    const stream = lanes[p.i];
    if (
      mode === 1 &&
      !stream.cooldown &&
      (free || carrying) &&
      (stream.x - p.x) * dir * (carrying ? -1 : 1) > 10
    ) {
      tx = stream.x;
      ty = stream.y;
    }
    const dx = tx - p.x,
      dy = clamp(ty, 125, 583) - p.y;
    const len = Math.max(0.1, Math.hypot(dx, dy));
    const speed =
      [2.51, 2.37, 2.06, 2.23][mode] *
      (carrying ? 0.77 : 1) *
      (!free && !carrying ? 1.21 : 1) *
      (p.slow ? 0.56 : 1) *
      (p.surge ? 1.52 : 1);
    const breeze = wind[leg] * (first ? -1 : 1) * 0.11;
    p.vx = fixed(p.vx * 0.9 + ((dx / len) * speed + breeze) * 0.1);
    p.vy = fixed(p.vy * 0.9 + (dy / len) * speed * 0.1);
    p.x = clamp(p.x + p.vx, 88, 1112);
    p.y = clamp(p.y + p.vy, 119, 589);
    if (frame % 3 === 0) {
      p.wake.push({ x: p.x, y: p.y });
      if (p.wake.length > 23) p.wake.shift();
    }
    if (!p.reload && q.hp && d < [310, 337, 265][p.style] + (mode === 2 ? 82 : 0)) {
      const time = Math.max(8, Math.round(d / 8));
      const accuracy = mode === 2 ? 0.94 : p.style === 1 ? 0.65 : 0.81;
      shots.push({
        side: p.i,
        kind: p.style,
        x: p.x,
        y: p.y,
        tx: q.x + q.vx * time * accuracy,
        ty: q.y + q.vy * time * accuracy,
        life: time,
        total: time,
        power: [19, 34, 17][p.style] + (mode === 2 ? 5 : 0),
      });
      if (p.style === 2) p.shield = 33;
      p.reload = [51, 82, 67][p.style] - (mode === 2 ? 10 : 0);
    }
  }
  function hit(p, power, slow = false) {
    if (!p.hp) return;
    const guarded = p.shield > 0;
    if (slow && !guarded) p.slow = 37;
    const damage = Math.round(
      power * (guarded ? 0.25 : 1) * (p.i === treasure.owner ? 1 / (1 + treasure.drops * 0.66) : 1),
    );
    p.hp = Math.max(0, p.hp - damage);
    p.flash = 9;
    ships[1 - p.i].hits++;
    bursts.push({
      x: p.x,
      y: p.y,
      life: 32,
      label: guarded ? "格挡" : slow ? "断帆" : "−" + damage,
      size: p.hp ? 50 : 91,
    });
  }
  return {
    ships,
    lanes,
    scores,
    treasure,
    shots,
    bursts,
    frames: 12,
    planCount: 12,
    steer: (_, plan) => plan,
    start(seed) {
      first = seed;
      reset();
    },
    get frame() {
      return frame;
    },
    get finished() {
      return scores.includes(3);
    },
    get wind() {
      return wind[leg] * (first ? -1 : 1);
    },
    get message() {
      return frame < until ? notice : "";
    },
    advance(orders) {
      frame++;
      if (pause) {
        if (!--pause) {
          leg++;
          reset();
        }
        return;
      }
      for (let i = bursts.length - 1; i >= 0; i--) if (--bursts[i].life === 0) bursts.splice(i, 1);
      const old = ships.map(({ x, y, vx, vy, hp }) => ({ x, y, vx, vy, hp }));
      ships.forEach((p, i) => sail(p, old[1 - i], orders[i]));
      for (let i = shots.length - 1; i >= 0; i--) {
        const b = shots[i];
        if (--b.life) continue;
        shots.splice(i, 1);
        const q = ships[1 - b.side];
        if (q.hp && Math.hypot(q.x - b.tx, q.y - b.ty) < 42) hit(q, b.power, b.kind === 0);
        else bursts.push({ x: b.tx, y: b.ty, life: 27, label: "", size: 32 });
      }
      for (const lane of lanes) {
        if (lane.cooldown) {
          lane.cooldown--;
          continue;
        }
        for (const p of ships)
          if (p.hp && dist(lane, p) < 49) {
            p.surge = 72;
            lane.cooldown = 170;
          }
      }
      const [a, b] = ships;
      if (a.hp && b.hp && dist(a, b) < 68) {
        const d = Math.max(0.1, dist(a, b)),
          nx = (a.x - b.x) / d,
          ny = (a.y - b.y) / d;
        // Deflect both hulls with equal impulse. A ram may break a blockade.
        for (const p of ships) {
          const sign = p.i ? -1 : 1;
          const push = (68 - d) / 2;
          p.x = fixed(p.x + sign * nx * push);
          p.y = fixed(p.y + sign * ny * push);
          if (!p.ram) {
            const ram = orders[p.i] % 4 === 3;
            hit(ships[1 - p.i], ram ? 54 : 14);
            p.ram = 78;
            p.vx = fixed(sign * nx * 3.9);
            p.vy = fixed(sign * ny * 3.9 + (p.i ? 1 : -1) * 3 * (first ? -1 : 1));
          }
        }
      }
      for (const p of ships)
        if (!p.hp && !p.wait) {
          p.wait = 119;
          p.sunk++;
          p.wake.length = 0;
          if (treasure.owner === p.i) {
            treasure.owner = -1;
            treasure.drops++;
            announce("宝箱落水");
          }
        }
      if (treasure.owner < 0) {
        const candidates = ships.filter((p) => p.hp && dist(p, treasure) < 57);
        if (candidates.length) {
          const best =
            candidates.length === 1
              ? candidates[0]
              : dist(a, treasure) === dist(b, treasure)
                ? ships[(leg + first) % 2]
                : dist(a, treasure) < dist(b, treasure)
                  ? a
                  : b;
          treasure.owner = best.i;
          announce((best.i ? "粉方" : "蓝方") + "夺宝");
        }
      }
      if (treasure.owner >= 0) {
        const p = ships[treasure.owner];
        treasure.x = p.x;
        treasure.y = p.y;
        if (dist(p, home(p.i)) < 60) {
          scores[p.i]++;
          pause = 67;
          announce((p.i ? "粉方" : "蓝方") + "运抵港口  +1");
        }
      }
    },
    snapshot() {
      const owner = treasure.owner;
      const situation = owner < 0 ? "争夺宝箱" : (owner ? "粉方" : "蓝方") + "护送中";
      return {
        scores,
        finished: this.finished,
        winner: scores.indexOf(3),
        options: [plans, plans],
        hints: ships.map(
          (p, i) =>
            (owner < 0 ? "无主" : i === owner ? "我护送" : "敌护送") +
            (i === owner ? " 距港" + Math.round(dist(p, home(i))) : " 距宝" + Math.round(dist(p, treasure))) +
            " 血" +
            p.hp +
            ":" +
            ships[1 - i].hp +
            " 距敌" +
            Math.round(dist(p, ships[1 - i])) +
            (!frame ? " 风待定" : this.wind === (i ? -1 : 1) ? " 去顺风" : " 回顺风"),
        ),
        stats: ships.map((p) => "船体 " + p.hp + " · 命中 " + p.hits + " · 沉没 " + p.sunk),
        situation: pause ? notice : situation,
      };
    },
  };
}
