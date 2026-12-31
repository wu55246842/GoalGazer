// All timings are fixed 60 Hz combat frames. One order controls an approach
// and an attack style. A committed swing cannot be cancelled by a new order.
export const moves = {
  jab: { wind: 8, end: 24, reach: 155, damage: 6, push: 14 },
  cross: { wind: 10, end: 28, reach: 175, damage: 8, push: 24 },
  kick: { wind: 17, end: 42, reach: 218, damage: 13, push: 125 },
  sweep: { wind: 13, end: 36, reach: 190, damage: 9, push: 56 },
  upper: { wind: 12, end: 45, reach: 161, damage: 15, push: 116 },
  dive: { wind: 28, end: 52, reach: 182, damage: 14, push: 83 },
  super: { wind: 20, end: 62, reach: 374, damage: 23, push: 215 },
};
const patterns = [
  ["jab", "cross", "upper"],
  ["sweep", "kick", "kick"],
  ["cross", "upper", "kick"],
  ["dive", "cross", "kick"],
];
const plans = Array.from({ length: 12 }, (_, i) => i);
function fighter(i) {
  return {
    i,
    x: i ? 910 : 290,
    dir: i ? -1 : 1,
    hp: 100,
    energy: 0,
    guard: 100,
    blocking: false,
    series: 0,
    chain: 0,
    best: 0,
    count: 0,
    walk: 0,
    step: 0,
    stun: 0,
    push: 0,
    air: 0,
    next: 0,
    attack: null,
    guardWait: 0,
    flash: 0,
    last: -100,
    lastHit: -100,
    hitCount: 0,
  };
}
export function createStrike() {
  let frame = 0,
    opener = 0,
    freeze = 0,
    round = 1,
    pause = 0,
    intro = 0,
    hit = null;
  const fighters = [fighter(0), fighter(1)],
    scores = [0, 0];
  function reset() {
    fighters.splice(0, 2, fighter(0), fighter(1));
    intro = 46;
    hit = null;
    fighters[(opener + round) % 2].next = 9;
  }
  function decide(p, other, plan, dist) {
    const mode = plan % 4,
      style = Math.floor(plan / 4);
    p.walk = 0;
    p.blocking = false;
    if (p.flash > 0) p.flash--;
    if (p.stun) {
      p.stun--;
      p.x -= p.dir * p.push;
      p.push *= 0.88;
      p.air = Math.max(0, p.air - 1);
      return;
    }
    p.guard = Math.min(100, p.guard + 0.32);
    if (p.attack) {
      const a = p.attack;
      a.age++;
      if (a.name === "dive" && a.age <= a.wind && dist > 116) p.x += p.dir * 5.7;
      if (a.age >= a.end) {
        p.attack = null;
        // Leave a punish window after a committed string.
        p.next =
          frame +
          (p.series % 3 === 0 ? 27 : 6) +
          ((p.count * 13 + round * 5 + (p.i === opener ? 3 : 11)) % 15);
      }
      return;
    }
    const reactive = other.attack && other.attack.age >= 3 && other.attack.age < other.attack.wind;
    const guard = mode === 2 && p.guard > 5 && dist < 265 && frame > p.guardWait;
    if (guard && reactive && frame - p.last < 95) {
      p.blocking = true;
      return;
    }
    const index = p.series % 3;
    const name = p.energy >= 100 ? "super" : patterns[mode][index];
    const spec = moves[name];
    const wanted = name === "dive" ? 290 : spec.reach - 14;
    if (dist > wanted) {
      p.walk = 1;
      p.x += p.dir * ([5.4, 3.8, 3.1, 4.8][mode] + (style === 0 ? 0.5 : 0));
    } else if (frame >= p.next) {
      const rhythm = (p.count * 5 + round * 7 + (p.i === opener ? 0 : 3)) % 7;
      const wind = spec.wind + rhythm + (style === 0 ? -2 : style === 1 ? 3 : 0);
      p.attack = { ...spec, name, age: 0, style, wind, mode, resolved: false };
      if (name === "super") p.energy = 0;
      p.series++;
      p.count++;
      p.last = frame;
    } else if (mode === 1 && dist < 145 && name !== "super") {
      p.walk = -1;
      p.x -= p.dir * 3.7;
    } else
      p.blocking = guard || (reactive && (p.count + round) % 3 === 0 && p.guard > 12 && frame > p.guardWait);
    p.step += Math.abs(p.walk);
  }
  function connect(p, q, a, block) {
    const special = a.name === "super",
      heavy = a.style === 1;
    const cost = heavy ? 58 : 32;
    const broken = block && (q.guard < cost || a.name === "dive" || special);
    const deflected = block && !broken;
    const damage = deflected ? 2 : Math.round(a.damage * [0.83, 1.26, 1][a.style]);
    q.hp = Math.max(0, q.hp - damage);
    q.guard = Math.max(0, q.guard - (block ? cost : 10));
    q.guardWait = frame + (broken ? 78 : 22);
    q.attack = null;
    q.stun = deflected ? 7 : broken ? 34 : special ? 36 : 17;
    q.air = !deflected && (a.name === "upper" || special) ? q.stun : 0;
    q.push = (deflected ? 19 : a.push) / 7.3;
    q.flash = deflected ? 4 : 10;
    if (deflected) q.next = frame + 8;
    else q.next = frame + q.stun + 1;
    if (!special) p.energy = Math.min(100, p.energy + (a.style === 2 ? 36 : 18));
    q.energy = Math.min(100, q.energy + (deflected ? 10 : 17));
    if (!deflected) {
      p.chain = frame - p.lastHit < 61 ? p.chain + 1 : 1;
      p.lastHit = frame;
      p.hitCount++;
      p.best = Math.max(p.best, p.chain);
      q.chain = 0;
    }
    freeze = Math.max(freeze, special ? 10 : deflected ? 3 : 5);
    hit = {
      side: p.i,
      x: q.x + q.dir * 52,
      y: a.name === "sweep" ? 532 : a.name === "upper" ? 367 : 405,
      frame,
      damage,
      deflected,
      broken,
      special,
    };
  }
  return {
    fighters,
    scores,
    frames: 12,
    planCount: 12,
    steer: (_, plan) => plan,
    start(seed) {
      opener = seed;
      intro = 48;
      fighters[1 - seed].next = 10;
    },
    get finished() {
      return scores.includes(2);
    },
    get scene() {
      return { frame, freeze, round, hit, pause, intro };
    },
    advance(orders) {
      if (freeze) {
        freeze--;
        return;
      }
      if (pause) {
        if (!--pause) {
          round++;
          reset();
        }
        return;
      }
      if (intro) {
        intro--;
        return;
      }
      frame++;
      const [l, r] = fighters;
      const d = r.x - l.x;
      // Both reactions read the same pre-frame pose, irrespective of draw order.
      const attacks = fighters.map((p) => (p.attack ? { ...p.attack } : null));
      fighters.forEach((p, i) => decide(p, { attack: attacks[1 - i] }, orders[i], d));
      // Keep range thresholds identical after reflecting the arena.
      for (const p of fighters) p.x = Math.round(p.x * 1024) / 1024;
      l.x = Math.max(93, l.x);
      r.x = Math.min(1107, r.x);
      if (r.x - l.x < 106) {
        const mid = Math.max(146, Math.min(1054, (l.x + r.x) / 2));
        l.x = mid - 53;
        r.x = mid + 53;
      }
      const impacts = [];
      for (const p of fighters) {
        const a = p.attack,
          q = fighters[1 - p.i];
        if (!a || a.resolved || a.age < a.wind || a.age > a.wind + 4 || r.x - l.x > a.reach) continue;
        if (q.attack?.name === "dive" && q.attack.age > 4 && q.attack.age < 24 && a.name === "sweep")
          continue;
        a.resolved = true;
        impacts.push([p, q, a, q.blocking]);
      }
      for (const impact of impacts) connect(...impact);
      if (!l.hp || !r.hp) {
        pause = 76;
        if (l.hp !== r.hp) scores[Number(r.hp > l.hp)]++;
      }
    },
    snapshot() {
      const [l, r] = fighters;
      const gap = Math.floor(r.x - l.x);
      return {
        scores,
        finished: this.finished,
        winner: scores[0] === scores[1] ? -1 : Number(scores[0] < scores[1]),
        options: [plans, plans],
        hints: fighters.map((p, i) => {
          const q = fighters[1 - i];
          return (
            "距" +
            gap +
            " 生命" +
            p.hp +
            ":" +
            q.hp +
            " 气" +
            p.energy +
            ":" +
            q.energy +
            " 敌防" +
            Math.round(q.guard) +
            (pause ? " 换局" : "")
          );
        }),
        stats: fighters.map((p) => "生命 " + p.hp + " · 气 " + p.energy + " · 最高连击 " + p.best),
        situation:
          "第 " +
          round +
          " 局 · " +
          (pause ? (l.hp === r.hp ? "双倒" : "KO") : gap < 195 ? "近身交锋" : "寻找距离"),
      };
    },
  };
}
