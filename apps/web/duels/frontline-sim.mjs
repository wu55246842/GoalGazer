// Logical positions use the same 1200 x 700 coordinates as the tactical map.
// Damage is resolved after both sides act. No rendering or wall time in the simulation.
export const roads = [237, 463];
export const hqMax = 1000;
export const types = [
  // Scout, tank, artillery, sentry. Damage versus each class and headquarters.
  { cost: 45, hp: 68, speed: 2.45, range: 101, delay: 11, power: [11, 5, 21, 8, 10] },
  { cost: 83, hp: 162, speed: 1.35, range: 156, delay: 29, power: [48, 34, 29, 34, 38] },
  { cost: 72, hp: 74, speed: 1.16, range: 240, delay: 48, power: [21, 85, 40, 49, 57] },
  { hp: 260, speed: 0, range: 184, delay: 22, power: [23, 19, 24] },
];
const plans = Array.from({ length: 12 }, (_, i) => i);
export const worldX = (side, x) => (side ? 1200 - x : x);
export function createFrontline(round = 1, first = 0) {
  const teams = [0, 1].map((i) => ({
    side: i,
    x: worldX(i, 94),
    y: 350,
    hp: hqMax,
    kind: 4,
    funds: 138,
    level: 0,
    build: 0,
    next: 1,
    produced: 0,
    charge: 0,
    kills: 0,
    serial: 0,
    miner: 0,
    flash: 0,
    notice: "",
    until: 0,
  }));
  const units = [],
    shots = [],
    sparks = [],
    posts = [0, 0];
  let tick = 0;
  function start(seed) {
    first = seed;
    // The side with the later first convoy has the first silo primed.
    for (const t of teams) {
      const primed = t.side === (first + round - 1) % 2;
      t.charge = primed ? 70 : 0;
      t.next = primed ? 10 : 1;
    }
  }
  start(first);
  const report = (t, text) => {
    t.notice = text;
    t.until = tick + 55;
  };
  function spawn(t, kind, lane, x) {
    const index = t.serial++;
    const hp = types[kind].hp;
    units.push({
      side: t.side,
      lane,
      kind,
      hp,
      x: worldX(t.side, x),
      y: roads[lane] + (kind === 3 ? (lane ? 70 : -70) : (((index * 47) % 5) - 2) * 15),
      flash: 0,
      cooldown: 0,
      serial: index,
      angle: t.side ? Math.PI : 0,
      fire: 0,
    });
  }
  for (const t of teams) {
    for (let lane = 0; lane < 2; lane++) {
      spawn(t, 3, lane, 223);
      spawn(t, 0, lane, 332);
      spawn(t, 1, lane, 274);
    }
  }
  function produce(t, order) {
    const side = t.side,
      mode = order % 4,
      route = Math.floor(order / 4);
    t.miner = (t.miner + 1) % 120;
    if (!t.miner) {
      t.funds += 140 + t.level * 44;
      report(t, "矿车入库 +" + (140 + t.level * 44));
    }
    if (t.build && --t.build === 0) {
      t.level++;
      report(t, "精炼厂升级");
    }
    if (mode === 3 && t.level < 2 && !t.build && t.funds >= 100) {
      t.funds -= 100;
      t.build = 94;
      report(t, "扩建精炼厂");
    }
    const kind = mode === 3 ? [1, 0, 2, 0][t.produced % 4] : mode;
    const lane = route === 2 ? t.produced % 2 : route;
    const cost = types[kind].cost + (route === 2 ? 10 : 0);
    if (tick >= t.next && t.funds >= cost && units.filter((u) => u.side === side).length < 20) {
      t.funds -= cost;
      spawn(t, kind, lane, 148);
      t.produced++;
      t.next = tick + [29, 48, 45][kind];
    }
    // Silo power comes from the refinery and captured outposts. Missiles
    // fly across the field like other ordnance and only score on impact.
    t.charge +=
      2.15 + t.level * 0.2 + posts.filter((n) => Math.abs(n) === 60 && (n > 0 ? 0 : 1) === side).length * 1.5;
    if (t.charge >= 760) {
      t.charge -= 760;
      launch(t, teams[1 - side], 155, 52);
      report(t, "重型导弹发射");
    }
  }
  function launch(u, q, power, life) {
    shots.push({
      side: u.side,
      kind: u.kind,
      fromX: u.x,
      fromY: u.y - 10,
      x: q.x,
      y: q.y,
      target: q,
      life,
      total: life,
      power,
    });
  }
  function act(u) {
    const spec = types[u.kind],
      dir = u.side ? -1 : 1,
      enemy = teams[1 - u.side];
    const distHQ = Math.hypot(Math.round((enemy.x - u.x) * 100) / 100, enemy.y - u.y);
    let dist = Infinity,
      target = null,
      space = Infinity;
    for (const v of units) {
      if (v.lane !== u.lane || u === v) continue;
      const dx = Math.round((v.x - u.x) * dir * 100) / 100;
      if (v.side === u.side) {
        if (v.kind !== 3 && Math.abs(u.y - v.y) < 27 && (dx > 0 || (!dx && v.serial < u.serial)))
          space = Math.min(space, dx);
      } else {
        const d = Math.hypot(dx, v.y - u.y);
        if (d < dist && d <= spec.range) {
          target = v;
          dist = d;
        }
      }
    }
    if (!target && distHQ <= spec.range + 40) {
      target = enemy;
      dist = distHQ;
    }
    if (u.cooldown > 0) u.cooldown--;
    if (u.fire) u.fire--;
    if (target) {
      u.angle = Math.atan2(target.y - u.y, target.x - u.x);
      if (!u.cooldown) {
        u.fire = 5;
        // Separate per-unit reload cycles avoid turn-order priority in mirror matches.
        const phase = (u.serial * 7 + tick * 13 + (u.side === first ? 0 : 5) + round * 3) % 9;
        u.cooldown = spec.delay + phase - 4;
        launch(u, target, spec.power[target.kind], Math.max(3, Math.ceil(dist / (u.kind === 2 ? 12 : 22))));
      }
    } else if (u.kind !== 3) {
      u.angle = u.side ? Math.PI : 0;
      u.move = dir * Math.min(spec.speed, Math.max(0, space - 36));
    }
  }
  function impact() {
    for (let i = shots.length - 1; i >= 0; i--) {
      const shot = shots[i],
        p = shot.target;
      if (p.hp > 0) {
        shot.x = p.x;
        shot.y = p.y;
      }
      if (--shot.life > 0) continue;
      shots.splice(i, 1);
      sparks.push({ x: shot.x, y: shot.y, life: 10, size: [13, 24, 34, 18, 80][shot.kind] });
      if (p.hp <= 0) continue;
      p.hp = Math.max(0, p.hp - shot.power);
      p.flash = 5;
      if (p.hp === 0) {
        teams[shot.side].kills++;
        sparks.push({ x: p.x, y: p.y, life: 24, size: p.kind >= 3 ? 88 : 46 });
      }
    }
    for (let i = units.length - 1; i >= 0; i--) if (units[i].hp <= 0) units.splice(i, 1);
  }
  function step(orders) {
    tick++;
    for (let i = sparks.length - 1; i >= 0; i--) if (--sparks[i].life <= 0) sparks.splice(i, 1);
    for (const p of [...teams, ...units]) if (p.flash) p.flash--;
    for (const t of teams) produce(t, orders[t.side]);
    for (const u of units) act(u);
    for (const u of units)
      if (u.move) {
        u.x = Math.round((u.x + u.move) * 100) / 100;
        if (worldX(u.side, u.x) > 920) u.y += (350 - u.y) * 0.043;
        u.move = 0;
      }
    impact();
    for (let lane = 0; lane < 2; lane++) {
      let balance = 0;
      for (const u of units) if (u.lane === lane && Math.abs(u.x - 600) < 124) balance += u.side ? -1 : 1;
      if (balance) posts[lane] = Math.max(-60, Math.min(60, posts[lane] + Math.sign(balance) * 2));
    }
  }
  return {
    teams,
    units,
    shots,
    sparks,
    posts,
    get tick() {
      return tick;
    },
    planCount: 12,
    frames: 12,
    start,
    steer: (_, plan) => plan,
    advance(orders, frame) {
      if (frame % 2 === 0) step(orders);
    },
    get finished() {
      return teams.some((t) => !t.hp);
    },
    snapshot() {
      const scores = teams.map((t) => t.hp);
      const armies = teams.map((t) => units.filter((u) => u.side === t.side && u.kind !== 3));
      const lanes = armies.map((a) => [0, 1].map((l) => a.filter((u) => u.lane === l).length).join("/"));
      const flags = posts.map((v) => (v === 60 ? "蓝" : v === -60 ? "粉" : "争")).join(" · ");
      return {
        scores,
        finished: this.finished,
        winner: scores[0] === scores[1] ? -1 : Number(scores[0] < scores[1]),
        options: [plans, plans],
        hints: teams.map(
          (t, i) =>
            "矿" +
            t.funds +
            "厂" +
            (1 + t.level) +
            " 上/下我" +
            lanes[i] +
            "敌" +
            lanes[1 - i] +
            " 敌车坦炮" +
            [0, 1, 2].map((k) => armies[1 - i].filter((u) => u.kind === k).length).join("/") +
            " 哨" +
            posts.map((v) => (Math.abs(v) < 60 ? "争" : v > 0 === (i === 0) ? "我" : "敌")).join(""),
        ),
        stats: teams.map((t, i) => "矿 " + t.funds + " · 在战 " + armies[i].length + " · 击毁 " + t.kills),
        situation: "上下前哨 · " + flags,
      };
    },
  };
}
