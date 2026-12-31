import { clamp, dist, mix } from "./arena.mjs";
const team = ["#49ecff", "#ff6092"],
  PI = Math.PI;
const angle = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const nearest = (p, arr) => arr.reduce((a, b) => (dist(p, b) < dist(p, a) ? b : a));

export function guns(s) {
  const { k, rng } = s;
  const mounts = (s.mounts = []);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < (k === 2 ? 3 : 1); j++)
      mounts.push({
        i,
        x: i ? 1049 - j * 116 : 151 + j * 116,
        y: k === 2 ? 453 + j * 37 : 475,
        angle: i ? 3.8 : -0.68,
        hp: k === 2 ? 40 : 120,
        heat: 0,
      });
  s.armor = [30, 30];
  s.ridge = 325;
  s.wind = 0;
  s.shots = [];
  s.targets = [];
  s.shield = [0, 0];
  s.scores = k === 1 ? [0, 0] : [120, 120];
  const alive = (i) => mounts.filter((a) => a.i === i && a.hp > 0);
  function burst(b) {
    s.event(b.x, b.y, team[b.i], "", 0.85);
    b.dead = true;
  }
  return {
    step(m, z) {
      s.wind = Math.sin(s.t / 225) * 0.019;
      if (k === 1 && s.t % 115 === 1)
        s.targets.push({ x: 350 + rng() * 500, y: 92, vx: rng() * 1.8 - 0.9, vy: 1.3 + rng() * 0.9, hp: 1 });
      for (const c of s.targets) {
        c.x += c.vx;
        c.y += c.vy;
      }
      for (const a of mounts) {
        const { i } = a;
        if (a.hp <= 0) continue;
        if (k === 3) {
          a.x = (i ? 940 : 260) + Math.sin(s.t / 94 + i * 4) * 125;
          a.y = 485 + Math.sin(s.t / 29 + i) * 29;
        }
        if (k === 4) s.shield[i] = Math.min(100, s.shield[i] + (m[i] === 3 ? 0.208 : 0.105));
        if (--a.heat > 0) continue;
        const enemy = k === 1 ? s.targets.filter((c) => c.hp > 0 && c.y < 560) : alive(1 - i);
        if (!enemy.length) continue;
        const b =
          m[i] === 3
            ? enemy.reduce((a, b) => (a.hp < b.hp ? a : b))
            : m[i] === 2
              ? enemy[0]
              : nearest(a, enemy);
        const time = Math.round([70, 110, 94, 85][m[i]] * (z[i] === 0 ? 0.86 : 1));
        const lead = m[i] === 2 ? 1 : m[i] === 3 ? 0.78 : 0.42;
        const tx =
          k === 3
            ? (i ? 260 : 940) + 125 * Math.sin((s.t + time * lead) / 94 + (1 - i) * 4)
            : b.x + (b.vx || 0) * time * lead;
        const ty = b.y + (b.vy || 0) * time * lead;
        const scatter = (rng() - 0.5) * 61;
        let vx = (tx - a.x + scatter) / time - s.wind * time * 0.45,
          vy = (ty - a.y) / time - 0.034 * (time + 1);
        a.angle = Math.atan2(vy, vx);
        a.heat =
          [79, 149, 114][z[i]] +
          (k === 2 ? 101 : 0) +
          (k === 4 && m[i] === 3 ? 21 : 0) +
          Math.floor(rng() * 21);
        for (let j = z[i] === 2 ? -1 : 0; j <= (z[i] === 2 ? 1 : 0); j++)
          s.shots.push({
            i,
            x: a.x,
            y: a.y,
            vx: vx + j * 0.58,
            vy: vy + j * 0.22,
            dmg: [8, 22, 6][z[i]],
            age: 0,
            history: [],
          });
        s.event(a.x + Math.cos(a.angle) * 46, a.y + Math.sin(a.angle) * 46, team[i], "", 0.5);
      }
      for (const b of s.shots) {
        if (b.age++ % 2 === 0) b.history.push([b.x, b.y]);
        if (b.history.length > 17) b.history.shift();
        b.vy += 0.068;
        b.vx += s.wind;
        b.x += b.vx;
        b.y += b.vy;
        if (k === 2 && Math.abs(b.x - 600) < 60 && b.y > s.ridge) {
          s.ridge += b.dmg * 1.4;
          burst(b);
          continue;
        }
        const j = 1 - b.i;
        if (k === 4 && s.shield[j] >= 41 && dist(mounts[j], b) < 125) {
          s.shield[j] -= 41;
          burst(b);
          continue;
        }
        const victims = k === 1 ? s.targets : alive(j);
        for (const a of victims) {
          if (a.hp <= 0 || dist(a, b) > (k === 1 ? 44 : 55) + Math.min(35, s.t * 0.007)) continue;
          burst(b);
          if (!k && s.armor[j] > 0) {
            const absorbed = Math.min(s.armor[j], b.dmg);
            s.armor[j] -= absorbed;
            b.dmg -= absorbed;
            s.event(a.x, a.y - 86, team[j], s.armor[j] ? "ARMOR" : "BREACH");
            if (!b.dmg) break;
          }
          a.hp = Math.max(0, a.hp - b.dmg);
          if (k === 1) s.point(b.i, 1, 5);
          else {
            s.scores[j] = alive(j).reduce((n, x) => n + x.hp, 0);
            if (!s.scores[j]) s.end(b.i);
          }
          s.event(a.x, a.y, team[b.i], k === 1 ? "+1" : "−" + b.dmg, 1.3);
          break;
        }
        if (b.y > 603 || b.x < 0 || b.x > 1200) b.dead = true;
      }
      s.targets = s.targets.filter((c) => c.hp > 0 && c.y < 580);
      s.shots = s.shots.filter((b) => !b.dead);
    },
    stats: (i) => "× " + alive(i).length + " · " + Math.floor(k ? s.shield[i] : s.armor[i]) + " ◇",
    hint: (i) =>
      "风" +
      Math.round(1000 * s.wind) +
      " 敌距" +
      Math.round(Math.abs(mounts.at(-1).x - mounts[0].x)) +
      " 在途" +
      s.shots.filter((a) => a.i !== i).length +
      (k === 1
        ? " 目标" + s.targets.length
        : k === 0
          ? " 敌甲" + s.armor[1 - i]
          : k === 4
            ? " 护盾" + Math.round(s.shield[i]) + " 追击时加快充盾"
            : " 敌炮" + alive(1 - i).length),
  };
}

export function flight(s) {
  const { k, rng } = s;
  const p = (s.players = [0, 1].map((i) => ({
    i,
    x: i ? 995 : 205,
    y: i ? 428 : 272,
    angle: i ? PI : 0,
    speed: 3,
    shield: 60,
    cool: 30,
    trail: [],
    cargo: false,
    drones: 3,
    respawn: 0,
  })));
  const core = { x: 600, y: 350 };
  s.relic = { ...core, v: 0 };
  s.shots = [];
  s.scores = k === 1 || k === 4 ? [0, 0] : [120, 120];
  function home(a) {
    return { x: a.i ? 1090 : 110, y: 350 };
  }
  function drop(a) {
    if (!a.cargo) return;
    a.cargo = false;
    s.relic.x = a.x;
    s.relic.y = a.y;
    s.relic.v = 35;
    s.relic.losses = (s.relic.losses || 0) + 1;
  }
  function force(a) {
    const r = Math.max(49, dist(a, core)),
      f = Math.min(0.44, 3800 / (r * r));
    a.vx += (f * (600 - a.x)) / r;
    a.vy += (f * (350 - a.y)) / r;
  }
  return {
    step(m, z) {
      const t = s.t,
        item = s.relic;
      item.v--;
      if (k === 4 && !p.some((a) => a.cargo)) {
        item.x = clamp(item.x + Math.sin(t / 64) * 0.84, 115, 1085);
        item.y = clamp(item.y + Math.cos(t / 61) * 0.87, 140, 560);
      }
      for (const a of p) {
        const i = a.i,
          b = p[1 - i],
          obj = k === 1 || k === 4;
        const target = obj
          ? a.cargo
            ? k === 1
              ? home(a)
              : { x: clamp(a.x * 2 - b.x, 115, 1085), y: clamp(a.y * 2 - b.y, 125, 575) }
            : b.cargo
              ? b
              : item
          : b;
        let bearing = angle(a, target),
          range = dist(a, b);
        if (!obj || b.cargo) {
          if (m[i] === 1) bearing += clamp(340 - range, -210, 210) / 180;
          if (m[i] === 2 && range < 220) bearing += 1.85;
          if (m[i] === 3 && !obj)
            bearing = angle(a, { x: b.x - 135 * Math.cos(b.angle), y: b.y - 135 * Math.sin(b.angle) });
        } else if (m[i] === 1) bearing += 0.32;
        if (k === 2 && dist(a, core) < 145) bearing = angle(core, a) + 0.8;
        const delta = clamp(wrap(bearing - a.angle), -0.073, 0.073);
        a.angle += delta;
        const pace = (m[i] === 0 ? 4 : 3.65) - Math.abs(delta) * 9.5;
        a.speed = mix(a.speed, pace * (a.cargo ? 0.84 : 1), 0.045);
        a.vx = Math.cos(a.angle) * a.speed;
        a.vy = Math.sin(a.angle) * a.speed;
        if (k === 2) force(a);
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 65 || a.x > 1135) a.angle = PI - a.angle;
        if (a.y < 119 || a.y > 581) a.angle = -a.angle;
        a.x = clamp(a.x, 65, 1135);
        a.y = clamp(a.y, 119, 581);
        if (t % 2 === 0) a.trail.push([a.x, a.y]);
        if (a.trail.length > 29) a.trail.shift();
        if (obj) {
          if (a.cargo) {
            item.x = a.x;
            item.y = a.y;
            if (k === 4) {
              s.point(i, 1 / 60, 20);
            }
            if (k === 1 && dist(a, home(a)) < 81) {
              s.point(i, 1, 4);
              s.event(a.x, a.y, team[i], "+1");
              a.cargo = false;
              Object.assign(item, { x: 450 + rng() * 300, y: 192 + rng() * 316, v: 20, losses: 0 });
            }
          } else if (!b.cargo && item.v < 0 && dist(a, item) < 49) {
            a.cargo = true;
            a.safe = t + 129 + (item.losses || 0) * 60;
            s.event(a.x, a.y, team[i], "◆");
          }
        }
        a.shield = Math.min(65, a.shield + (z[i] === 2 ? 0.31 : 0.045));
        if (k === 3 && t % 225 === 0) a.drones = Math.min(3, a.drones + 1);
        if (--a.cool <= 0) {
          const missile = z[i] === 1;
          const aim =
            angle(a, { x: b.x + ((b.vx || 0) * range) / 10, y: b.y + ((b.vy || 0) * range) / 10 }) +
            (rng() - 0.5) * 0.105;
          const n = k === 3 ? a.drones : 0;
          for (let j = 0; j <= n; j++) {
            let dir = aim + 0.049 * (j - n / 2);
            s.shots.push({
              i,
              x: a.x,
              y: a.y + (j - n / 2) * 17,
              dir,
              missile,
              age: 0,
              power: (missile ? 15 : 9) * (k === 3 ? 0.55 : 1),
            });
          }
          a.cool = [22, 51, 41][z[i]] + Math.floor(rng() * 6);
        }
      }
      const gap = dist(...p);
      if (gap < 74) {
        const dir = angle(...p);
        for (const a of p) {
          const push = (a.i ? 1 : -1) * (74 - gap) * 0.08;
          a.x = clamp(a.x + Math.cos(dir) * push, 65, 1135);
          a.y = clamp(a.y + Math.sin(dir) * push, 119, 581);
        }
      }
      for (const shot of s.shots) {
        const a = p[1 - shot.i];
        const speed = shot.missile ? 6 : 10;
        if (shot.missile) shot.dir += clamp(wrap(angle(shot, a) - shot.dir), -0.062, 0.062);
        shot.vx = Math.cos(shot.dir) * speed;
        shot.vy = Math.sin(shot.dir) * speed;
        if (k === 2) {
          force(shot);
          shot.dir = Math.atan2(shot.vy, shot.vx);
        }
        shot.x += shot.vx;
        shot.y += shot.vy;
        shot.age++;
        if (dist(a, shot) < 27 + Math.min(62, t / 110)) {
          let power = shot.power * (k === 0 && Math.cos(a.angle - shot.dir) > 0.42 ? 1.6 : 1);
          if (a.shield >= power) {
            a.shield -= power;
            power *= 0.33;
          }
          if (k === 3 && a.drones > 0) {
            a.drones--;
            power *= 0.5;
          }
          if (k === 1 || k === 4) {
            if (t > a.safe && a.shield < 35) drop(a);
          } else {
            s.scores[a.i] -= power;
            if (s.scores[a.i] <= 0) s.end(shot.i);
          }
          shot.age = 200;
          s.event(a.x, a.y, team[shot.i], "", 0.58);
        }
      }
      s.shots = s.shots.filter((b) => b.age < 138 && b.x > 0 && b.x < 1200 && b.y > 50 && b.y < 650);
    },
    stats: (i) =>
      "◈ " +
      Math.floor(p[i].shield) +
      " · " +
      (k === 3 ? "✦ " + p[i].drones : "× " + s.shots.filter((b) => b.i === i).length),
    hint: (i) =>
      "距" +
      Math.floor(dist(...p)) +
      " 我盾" +
      Math.round(p[i].shield) +
      " 敌盾" +
      Math.round(p[1 - i].shield) +
      (p[i].cargo ? "我持有" : p[1 - i].cargo ? "敌持有" : "") +
      " 来弹" +
      s.shots.filter((b) => b.i !== i).length,
  };
}

export function sport(s) {
  const { k, rng } = s;
  const p = (s.players = [0, 1].map((i) => ({ i, x: i ? 1030 : 170, y: k < 2 ? 531 : 350, vy: 0, cool: 0 })));
  const b = (s.ball = { x: 600, y: 295, vx: 0, vy: 0, tail: [], spin: 0, last: -1 }),
    defense = [0, 0];
  s.pins = [];
  s.blocks = [];
  s.hoops = [
    { x: 113, y: 321 },
    { x: 1087, y: 321 },
  ];
  for (let i = 0; i < 7; i++)
    s.pins.push({ x: 600 + Math.cos(i * 2.4) * 175, y: 350 + Math.sin(i * 2.4) * 143, r: 27 });
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 8; j++) s.blocks.push({ x: i ? 1140 : 60, y: 157 + j * 55, i, alive: true });
  function serve(i) {
    Object.assign(b, {
      x: 600,
      y: k === 1 ? 199 : 246 + rng() * 148,
      vx: (i ? -1 : 1) * (k < 2 ? 4 : 7),
      vy: k < 2 ? -3 : 2,
      tail: [],
      spin: 0,
      last: -1,
      owner: -1,
    });
    s.rally = 0;
    s.serveAt = s.t;
  }
  function goal(i, n = 1) {
    s.point(i, n, [5, 6, 5, 4, 6][k]);
    s.event(b.x, b.y, team[i], "+" + n, 1.5);
    s.freeze = 43;
    for (const block of s.blocks) block.radius = 24;
    serve(i);
  }
  serve(0);
  return {
    start(i) {
      serve(i);
    },
    step(m, z) {
      const age = s.t - s.serveAt;
      if (age < 32) return;
      b.tail.push([b.x, b.y]);
      if (b.tail.length > 24) b.tail.shift();
      for (const a of p) {
        const { i } = a,
          d = i ? -1 : 1,
          strategy = m[i];
        a.cool--;
        if (k === 0 || k === 1) {
          const goalX =
            k === 0
              ? clamp(b.x + b.vx * [4, 13, 21, 0][strategy], i ? 665 : 57, i ? 1143 : 535)
              : b.owner === i
                ? s.hoops[1 - i].x
                : b.x + b.vx * [2, 10, 20, 0][strategy];
          a.x = clamp(a.x + clamp((goalX - a.x) * 0.18, -5.5, 5.5), 62, 1138);
          a.vy += 0.44;
          a.y += a.vy;
          if (a.y >= 531) {
            a.y = 531;
            a.vy = 0;
            if (Math.abs(a.x - b.x) < [97, 140, 171, 64][strategy] && b.vy > 0 && b.y > 211 && a.cool <= 0)
              a.vy = -10.8;
          }
          if (
            k === 0 &&
            b.vy > 0 &&
            Math.abs(a.x - b.x) < Math.max(0, 81 - s.rally * 12) &&
            b.y > a.y - 92 &&
            b.y < a.y + 27 &&
            a.cool <= 0
          ) {
            const time = [69, 78, 58][z[i]],
              dest = (i ? (z[i] === 2 ? 409 : 180) : z[i] === 2 ? 791 : 1020) + (rng() - 0.5) * 210;
            b.vx = (dest - b.x) / time;
            b.vy = (536 - b.y) / time - 0.104 * (time + 1);
            b.last = i;
            a.cool = 37;
            s.rally++;
            s.event(a.x, b.y, team[i], "", 0.55);
          }
          if (k === 1 && a.cool <= 0) {
            if (b.owner === i) {
              b.x = a.x + d * 29;
              b.y = 454 + Math.sin(age * 0.2) * 15;
              if (Math.abs(a.x - s.hoops[1 - i].x) < [505, 630, 329][z[i]] || s.t - b.caught > 98) {
                const rim = s.hoops[1 - i],
                  time = [64, 72, 60][z[i]];
                const err = (rng() - 0.5) * (strategy === 2 ? 117 : 91);
                b.vx = (rim.x - b.x + err) / time;
                b.vy = (rim.y - b.y) / time - 0.104 * (time + 1);
                b.owner = -1;
                b.last = i;
                a.cool = 63;
              }
            } else if (
              Math.abs(a.x - b.x) < 64 &&
              Math.abs(a.y - 38 - b.y) < 89 &&
              b.vy >= 0 &&
              (b.owner < 0 || s.t - b.caught > 34)
            ) {
              if (b.owner >= 0) p[b.owner].cool = 152;
              b.owner = i;
              b.caught = s.t;
              b.vy = 0;
              b.vx = 0;
            }
          }
        } else {
          const track = b.y + b.vy * [3, 9, 14, 1][strategy];
          a.x = (i ? 1200 : 0) + d * [124, 200, 304, 98][strategy];
          const cap = Math.max(1.8, [6.1, 6.7, 7, 5][strategy] - s.rally * 0.44);
          a.y = clamp(a.y + clamp((track - a.y) * 0.13, -cap, cap), 157, 543);
          if (
            b.vx * d < 0 &&
            Math.abs(a.x - b.x) < 21 &&
            Math.abs(a.y - b.y) < Math.max(12, 72 - s.rally * 9)
          ) {
            b.vx = d * Math.min(20, 10 + s.rally * 1.3);
            b.vy = (b.y - a.y) * 0.085 + [rng() * 10 - 5, -6.3, 6.7][z[i]] + (rng() - 0.5) * 4;
            b.spin = k === 2 ? [0, 0.078, -0.078][z[i]] : 0;
            b.last = i;
            s.rally++;
            s.event(a.x, b.y, team[i], "", 0.54);
          }
        }
      }
      if (b.owner >= 0) return;
      const oldY = b.y;
      b.vy += k < 2 ? 0.208 : b.spin;
      b.x += b.vx;
      b.y += b.vy;
      if (k === 0) {
        if (Math.abs(b.x - 600) < 17 && b.y > 368 && b.vx * (600 - b.x) > 0) b.vx *= -0.7;
        if (b.y > 567 || b.x < 0 || b.x > 1200) goal(Number(b.x < 600));
      } else if (k === 1) {
        for (let j = 0; j < 2; j++)
          if (oldY < 321 && b.y >= 321 && Math.abs(b.x - s.hoops[j].x) < 51) {
            goal(1 - j, 2);
            return;
          }
        if (b.y > 570) {
          b.y = 570;
          b.vy = -Math.abs(b.vy) * 0.77;
        }
        if (b.x < 32 || b.x > 1168) {
          b.x = clamp(b.x, 32, 1168);
          b.vx *= -1;
        }
      } else {
        if (k === 3)
          for (const a of s.pins) {
            const r = dist(a, b) || 1,
              dx = (b.x - a.x) / r,
              dy = (b.y - a.y) / r,
              dot = b.vx * dx + b.vy * dy;
            if (r < a.r + 14 && dot < 0) {
              b.vx -= 2 * dot * dx;
              b.vy -= 2 * dot * dy;
              b.vx = Math.sign(b.vx || 1) * Math.max(4, Math.abs(b.vx));
              a.hit = s.t;
              s.event(a.x, a.y, "#ffda79", "", 0.58);
            }
          }
        if (b.y < 118 || b.y > 582) {
          b.vy *= -1;
          b.spin *= -1;
          b.y = clamp(b.y, 118, 582);
        }
        if (k === 4 && age > 300) {
          // After a long rally, the remaining shields spread to seal the gaps.
          for (const block of s.blocks)
            if (block.alive) block.radius = Math.min(240, 24 + (age - 300) * 0.72);
        }
        if (k === 4 && (b.x < 89 || b.x > 1111)) {
          const side = Number(b.x > 600),
            bricks = s.blocks.filter((q) => q.i === side && q.alive);
          const a = nearest(b, bricks);
          if (Math.abs(a.y - b.y) < (a.radius || 24) + 10) {
            a.alive = false;
            goal(1 - side);
            return;
          }
          b.vx *= -1;
          b.vy = clamp((a.y - b.y) * 0.04 + rng() * 4 - 2, -7, 7);
          b.x = side ? 1109 : 91;
        } else if (b.x < 26 || b.x > 1174) goal(Number(b.x < 600));
      }
    },
    stats: (i) => Math.round(p[i].x) + " / " + Math.round(p[i].y) + " · ×" + s.rally,
    hint: (i) =>
      "我位" +
      Math.round(p[i].x) +
      "," +
      Math.round(p[i].y) +
      " 球" +
      Math.round(b.x) +
      "," +
      Math.round(b.y) +
      " 速" +
      Math.round(b.vx) +
      "," +
      Math.round(b.vy) +
      " 连击" +
      s.rally,
  };
}
