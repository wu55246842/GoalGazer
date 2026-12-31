import { clamp, dist, mix } from "./arena.mjs";
const team = ["#49ecff", "#ff6092"];
export function fight(s) {
  const { k, rng } = s;
  const p = (s.players = [0, 1].map((i) => ({
    i,
    x: 340 + 520 * i,
    dir: i ? -1 : 1,
    hp: 150,
    guard: 56,
    charge: 0,
    burn: 0,
    energy: 12,
    blocking: false,
    stun: 0,
    walk: 0,
    step: 0,
    air: 0,
    wait: 0,
    attack: null,
    velocity: 0,
    combo: 0,
    last: -99,
  })));
  s.scores = [150, 150];
  s.ghosts = [];
  s.edge = 48;
  s.vent = 600;
  const hp = () => p.map((a) => Math.max(0, Math.ceil(a.hp)));
  function hit(a, m, style, shadow = false) {
    const b = p[1 - a.i],
      gap = Math.abs(a.x - b.x),
      heavy = style === 1,
      special = a.energy >= 88 && !shadow;
    const reach = [169, 226, 184, 218][m] + (k === 0 ? 62 : 0) + (special ? 49 : 0);
    if (gap > reach || (m === 1 && b.attack?.name === "dive" && b.attack.age > 5)) return;
    const counter = b.blocking && b.guard > 0 && m !== 3 && !shadow;
    if (counter) {
      b.guard -= heavy ? 25 : 14;
      b.energy = Math.min(100, b.energy + 14);
      if (b.guard > 0) {
        a.stun = 9;
        a.velocity = -a.dir * 5;
        a.hp -= 3;
        b.hp -= 1;
        s.event(b.x - b.dir * 45, 408, team[b.i], "PARRY");
        return;
      }
      b.stun = 36;
    }
    let damage = ([6, 9, 5, 11][m] + (heavy ? 5 : 0)) * (shadow ? 0.58 : 1);
    if (k === 0) {
      if (b.guard <= 0) damage *= 1.8;
      else {
        b.guard -= heavy ? 23 : 11;
        damage *= 0.55;
      }
    }
    if (k === 2) {
      if (heavy) {
        damage += b.charge * 5;
        b.charge = 0;
      } else b.charge = Math.min(5, b.charge + 1);
    }
    if (special) {
      damage += 17;
      a.energy = 0;
    }
    const grab = k === 1 && gap < 150 && heavy;
    if (grab) {
      b.air = 14;
      s.event(b.x, 315, team[a.i], "THROW", 1.5);
    }
    const push = grab ? 41 : (k === 1 ? 2.8 : 1) * (heavy ? 10 : m === 1 ? 8 : 5);
    b.velocity = a.dir * (special ? push * 1.7 : push);
    b.stun = Math.max(b.stun, heavy ? 13 : 7);
    a.combo = s.t - a.last < 58 ? a.combo + 1 : 1;
    a.last = s.t;
    b.hp -= damage * (k === 1 ? 0.34 : 1);
    s.freeze = heavy || special ? 5 : 2;
    s.event(
      b.x - b.dir * 33,
      390 + (m === 1 ? 115 : 0),
      special ? "#ffe099" : team[a.i],
      special ? "BURST" : shadow ? "ECHO" : a.combo > 1 ? a.combo + " HIT" : "−" + Math.ceil(damage),
      special ? 2 : 1,
    );
  }
  return {
    step(m, z) {
      if (k === 1) s.edge = 45 + Math.min(415, (s.t - (s.restarted || 0)) * 0.13);
      if (k === 3) {
        s.vent = 180 + ((Math.floor(s.t / 164) * 317 + 205) % 840);
        if (s.t % 164 === 135) s.event(s.vent, 554, "#ff934d", "FLARE", 2);
      }
      for (const a of p) {
        const i = a.i,
          b = p[1 - i],
          m0 = m[i],
          style = z[i],
          gap = Math.abs(b.x - a.x);
        a.air = Math.max(0, a.air - 1);
        a.x += a.velocity;
        a.velocity *= 0.84;
        if (k !== 1) a.x = clamp(a.x, 90, 1110);
        a.walk = 0;
        a.stun = Math.max(0, a.stun - 1);
        a.wait--;
        if (k === 3 && s.t % 164 >= 135 && Math.abs(a.x - s.vent) < 94 && a.attack?.name !== "dive")
          a.burn = 92;
        if (a.burn > 0) {
          a.hp -= 0.095;
          a.burn--;
        }
        if (a.stun > 0) {
          a.attack = null;
          a.blocking = false;
          continue;
        }
        if (a.attack) {
          const at = a.attack;
          at.age++;
          if (at.age === at.wind) {
            hit(a, at.m, at.z);
            if (k === 4) s.ghosts.push({ i, x: a.x, t: s.t, m: at.m, z: at.z });
          }
          if (at.age >= at.wind + 15) a.attack = null;
          continue;
        }
        a.blocking = m0 === 2 && a.guard > 0 && a.wait > 0;
        if (a.blocking) {
          a.burn = 0;
          if (k === 2 && s.t % 17 === 0) a.charge = Math.max(0, a.charge - 1);
        }
        if (a.guard <= 0 || gap > 245) a.guard = Math.min(56, a.guard + 1.35);
        const reach = [138, 193, 158, 175][m0] + (k === 0 ? 49 : 0);
        const closing = gap > reach || (k === 1 && gap > 117);
        const dodge = k === 3 && s.t % 164 > 86 && Math.abs(a.x - s.vent) < 118;
        const dx = dodge
          ? Math.sign(a.x - s.vent || a.dir) * 3.6
          : closing
            ? a.dir * (style === 0 ? 3.9 : 3.2)
            : gap < reach - 38 && k !== 1
              ? -a.dir * 1.3
              : 0;
        a.x += dx;
        a.walk = Math.sign(dx);
        a.step += 1;
        if (gap < reach + 21 && a.wait <= 0) {
          const wind = [9, 14, 12, 21][m0] + (style === 1 ? 7 : 0) + Math.floor(rng() * 6);
          a.attack = {
            name: a.energy >= 88 ? "super" : ["jab", "sweep", "cross", "dive"][m0],
            age: 0,
            wind,
            m: m0,
            z: style,
          };
          a.wait = wind + 18 + (m0 === 2 ? 24 : 0) + (style === 0 ? 0 : 6);
          a.energy = Math.min(100, a.energy + (style === 2 ? 24 : 9));
          a.blocking = false;
        }
      }
      for (const e of s.ghosts) if (s.t === e.t + 28) hit(p[e.i], e.m, e.z, true);
      s.ghosts = s.ghosts.filter((e) => s.t - e.t < 36);
      if (p[1].x - p[0].x < 106) {
        const c = (p[1].x + p[0].x) / 2;
        p[0].x = c - 53;
        p[1].x = c + 53;
      }
      for (const a of p) if (k === 1 && (a.x < s.edge || a.x > 1200 - s.edge)) a.hp = 0;
      s.scores = hp();
      if (p.every((a) => a.hp <= 0)) {
        for (const a of p) {
          a.hp = 35;
          a.burn = 0;
          a.x = 480 + a.i * 240;
          a.velocity = 0;
        }
        s.scores = hp();
        s.edge = 45;
        s.restarted = s.t;
        s.event(600, 300, "#f7cb4c", "OVERTIME");
      } else for (const a of p) if (a.hp <= 0) s.end(1 - a.i);
    },
    stats: (i) =>
      "HP " +
      Math.ceil(Math.max(0, p[i].hp)) +
      " · " +
      ["GUARD", "EDGE", "VOLT", "BURN", "ECHO"][k] +
      " " +
      Math.round(
        [
          p[i].guard,
          Math.min(p[i].x, 1200 - p[i].x) - s.edge,
          p[i].charge,
          p[i].burn,
          s.ghosts.filter((e) => e.i === i).length,
        ][k],
      ),
    hint: (i) =>
      "距" +
      Math.round(p[1].x - p[0].x) +
      " 我气" +
      p[i].energy +
      " 敌防" +
      Math.ceil(p[1 - i].guard) +
      " " +
      ["破防增伤", "出界败", "轻叠重爆", "格挡灭火", "分身追击"][k],
  };
}

export function cards(s) {
  const { k, rng } = s;
  let serial = 0;
  const deal = () => ({ rank: 1 + Math.floor(rng() * 8), suit: Math.floor(rng() * 3), serial: serial++ });
  // Both pilots see their opening hand before the shared opener is known.
  // Give them identical initial choices and alternate only the draw order.
  const opening = Array.from({ length: 4 }, deal);
  const p = (s.players = [0, 1].map(() => ({
    hand: opening.slice(),
    mana: 4,
    forge: [0, 0, 0],
    lanes: [0, 0, 0],
  })));
  s.handNo = 0;
  s.cardAt = 0;
  s.trump = 0;
  s.prize = 3;
  s.pot = 0;
  s.scores = k === 1 ? [70, 70] : [0, 0];
  const next = () => {
    s.trump = (s.trump + 1) % 3;
    s.prize = 2 + Math.floor(rng() * 5);
  };
  const info = (i) =>
    k === 1
      ? Math.max(0, s.scores[i]) + " HP"
      : k === 3
        ? p[i].forge.join("/")
        : k === 4
          ? p[i].lanes.join("/")
          : p[i].mana + " ♦";
  return {
    step(m, z) {
      if (s.t - s.cardAt < (s.handNo ? 165 : 114)) return;
      s.handNo++;
      s.cardAt = s.t;
      const order = s.first ? [1, 0] : [0, 1];
      const values = order.map((i) => {
        const a = p[i];
        const c = a.hand[m[i]],
          style = z[i];
        a.used = { ...c, index: m[i], style };
        a.hand[m[i]] = deal();
        let v = c.rank;
        if (k === 0) {
          if (c.suit === s.trump) v += 5;
          if (style === 1 && a.mana >= 2) {
            a.mana -= 2;
            v += 4;
          }
          if (style === 2) {
            let min = a.hand.reduce((u, j) => (j.rank < u.rank ? j : u));
            a.hand[a.hand.indexOf(min)] = deal();
            v += 1;
          }
          if (!style) a.mana = Math.min(9, a.mana + 2);
        } else if (k === 1) {
          if (style === 1) {
            v *= 2;
            s.scores[i] -= 4;
          }
          if (!style) s.scores[i] = Math.min(70, s.scores[i] + 2);
        } else if (k === 2) {
          const bid = Math.min([0, 2, 5][style], a.mana);
          a.mana = Math.min(9, a.mana - bid + 1);
          v += bid + Number(c.suit === s.trump) * 2;
        } else if (k === 3) {
          let target = style === 2 ? a.forge.indexOf(Math.min(...a.forge)) : c.suit;
          a.forge[target] += (style === 1 && c.rank >= 3) || c.rank === 8 ? 2 : 1;
          if (!style && c.rank >= 5) a.forge[(target + 1) % 3]++;
          for (let j = 0; j < 3; j++)
            if (a.forge[j] >= 4) {
              a.forge[j] -= 3;
              a.forge[(j + 1) % 3]++;
            }
          if (a.forge.every((n) => n > 0)) {
            s.scores[i]++;
            a.forge = a.forge.map((n) => n - 1);
          }
        } else a.lanes[style] += v + (c.suit === style ? 3 : 0);
        return v;
      });
      if (s.first) values.reverse();
      let w = Number(values[1] > values[0]);
      if (values[1] === values[0]) w = order[Number(rng() > 0.5)];
      if (k === 0 || k === 2) {
        if (values[0] === values[1]) s.pot++;
        else {
          s.scores[w] += (k === 0 ? 1 : s.prize) + s.pot;
          s.pot = 0;
        }
      } else if (k === 1) {
        for (let i = 0; i < 2; i++)
          s.scores[i] =
            s.scores[i] -
            Math.max(2, values[1 - i] - (z[i] === 2 ? 4 : 0)) -
            1 -
            Math.min(6, Math.floor(s.handNo / 5));
        w = Number(s.scores[1] > s.scores[0]);
      } else if (k === 4 && s.handNo % 4 === 0) {
        let delta = p[0].lanes.reduce((v, n, j) => v + Math.sign(n - p[1].lanes[j]), 0);
        if (delta) w = Number(delta < 0);
        else {
          const total = p.map((a) => a.lanes.reduce((u, v) => u + v, 0));
          if (total[0] !== total[1]) w = Number(total[1] > total[0]);
        }
        s.scores[w]++;
        s.season = p.map((a) => a.lanes);
        p.forEach((a) => (a.lanes = [0, 0, 0]));
      }
      const done = k === 1 ? Math.min(...s.scores) <= 0 : Math.max(...s.scores) >= (k === 2 ? 12 : 3);
      if (done && s.scores[0] !== s.scores[1]) s.end(Number(s.scores[1] > s.scores[0]));
      if (done && k === 1 && s.scores[0] === s.scores[1]) {
        s.scores = [23, 23];
        s.pot++;
      }
      if (k < 3 || (k === 4 && s.handNo % 4 === 0))
        s.event(600, 345, team[w], k === 4 ? "SEASON" : values.join("    :    "), 1.25);
      if (k === 3)
        for (const [i, a] of p.entries())
          s.event(i ? 1000 : 200, 244, team[i], "◆ " + a.forge.join(" "), 0.8);
      s.value = values;
      next();
    },
    stats: (i) => "♦ " + info(i) + " · " + p[i].hand.map((c) => c.rank).join(" "),
    hint: (i) =>
      "手牌点数/色" +
      p[i].hand.map((c) => c.rank + "/" + c.suit).join(" ") +
      " 我" +
      info(i) +
      " 敌" +
      info(1 - i) +
      (k === 0
        ? " 同色+5 色" + s.trump
        : k === 1
          ? " 押4翻倍 防减4"
          : k === 2
            ? " 色" + s.trump + " 拍品" + s.prize
            : k === 3
              ? " 三色各1合成"
              : " 色012加成对应左中右 季" + (s.handNo % 4) + "/4"),
  };
}

export function command(s) {
  const { k, rng } = s;
  const terrain = [
    [
      [125, 371],
      [324, 215],
      [372, 506],
      [600, 343],
      [828, 506],
      [876, 215],
      [1075, 371],
    ],
    [
      [130, 330],
      [310, 474],
      [410, 180],
      [600, 365],
      [790, 550],
      [890, 256],
      [1070, 400],
    ],
    [
      [120, 395],
      [338, 370],
      [513, 182],
      [600, 506],
      [687, 182],
      [862, 370],
      [1080, 395],
    ],
    [
      [119, 352],
      [313, 183],
      [354, 511],
      [600, 349],
      [846, 189],
      [887, 517],
      [1081, 348],
    ],
    [
      [139, 480],
      [275, 243],
      [512, 440],
      [600, 227],
      [688, 440],
      [925, 243],
      [1061, 480],
    ],
  ][k];
  const nodes = (s.nodes = terrain.map(([x, y], j) => ({
    j,
    x,
    y,
    owner: j === 0 ? 0 : j === 6 ? 1 : -1,
    n: j % 6 === 0 ? 46 : 8 + Math.abs(3 - j),
    home: j % 6 === 0,
  })));
  const packets = (s.packets = []),
    cool = [54, 54],
    energy = (s.energy = [0, 0]);
  s.blight = -1;
  s.scores = k === 4 ? [100, 100] : [0, 0];
  const owned = (i) => nodes.filter((n) => n.owner === i);
  const target = (i) => nodes[i ? 0 : 6];
  return {
    step(m, z) {
      const tick = s.t;
      s.blight = k === 3 ? (Math.floor(tick / 310) % 5) + 1 : -1;
      if (tick % 46 === 0)
        for (const n of nodes) {
          if (n.owner >= 0) n.n = Math.min(n.home ? 84 : 39, n.n + (n.home ? 6 : 3));
          if (n.j === s.blight) n.n = Math.max(1, n.n - 6);
        }
      for (let i = 0; i < 2; i++) {
        const list = owned(i),
          count = list.length;
        if (!count) {
          s.end(1 - i);
          return;
        }
        if (k === 0 || k === 3) {
          s.scores[i] = count;
          if (k === 3 && count >= 5) {
            s.end(i);
            return;
          }
        }
        if (k === 1 && nodes[3].owner === i) {
          energy[i]++;
          s.scores[i] = Math.floor(energy[i] / 60);
          if (energy[i] >= 900) s.end(i);
        }
        if (k === 2 && tick % 340 === 0) {
          const stations = [1, 3, 5].filter((j) => nodes[j].owner === i);
          if (stations.length) {
            s.scores[i]++;
            s.event(nodes[stations[0]].x, 303, team[i], "CARGO");
          }
        }
        if (k === 4) {
          energy[i] += count;
          if (energy[i] >= 1370) {
            s.scores[1 - i] -= 25;
            energy[i] = 0;
            s.event(target(i).x, target(i).y, team[i], "−25", 1.8);
            if (s.scores[1 - i] <= 0) s.end(i);
          }
        }
        if (--cool[i] > 0) continue;
        cool[i] = [48, 101, 69][z[i]] + Math.floor(rng() * 9);
        let best = -Infinity,
          order;
        for (const src of list) {
          if (src.n < 3) continue;
          for (const dst of nodes) {
            if (dst === src) continue;
            const friendly = dst.owner === i;
            if (friendly && (z[i] !== 2 || dst.n > 14 || src.n < 15)) continue;
            const d = dist(src, dst),
              forward = (i ? -1 : 1) * (dst.x - src.x);
            let v = src.n * 0.8 - d * 0.043 - dst.n * 0.43 + forward * 0.026 + rng() * 7;
            if (friendly) v += 4;
            else
              v +=
                m[i] === 0 && dst.j === 3
                  ? 33
                  : m[i] === 1 && dst.y < 320
                    ? 18
                    : m[i] === 2 && dst.home
                      ? 32
                      : m[i] === 3 && dst.owner < 0
                        ? 27
                        : 0;
            if (dst.j === s.blight) v -= 18;
            if (k === 2 && dst.j % 2 === 1) v += 9;
            if (dst.home && !friendly) v += tick / 54 - 10;
            if (v > best) {
              best = v;
              order = { src, dst, d };
            }
          }
        }
        if (!order) continue;
        const { src, dst, d } = order,
          n = Math.max(1, Math.floor(src.n * [0.38, 0.72, 0.54][z[i]]));
        src.n -= n;
        packets.push({ src, dst, i, n, x: src.x, y: src.y, travel: 0, speed: (z[i] === 0 ? 2.4 : 1.9) / d });
      }
      if (k === 2 && Math.max(...s.scores) >= 4 && s.scores[0] !== s.scores[1]) {
        s.end(Number(s.scores[1] > s.scores[0]));
        return;
      }
      for (const a of packets) {
        a.travel += a.speed;
        a.x = mix(a.src.x, a.dst.x, a.travel);
        a.y = mix(a.src.y, a.dst.y, a.travel);
        if (a.travel < 1) continue;
        const b = a.dst;
        if (b.owner === a.i) b.n += a.n;
        else {
          // Supply pressure grows as both fronts mobilize. No clock-based victor.
          b.n -= Math.round(a.n * (b.home && tick < 800 ? 0.38 : 1 + tick / 3800));
          s.event(b.x, b.y, team[a.i], "−" + a.n, 0.67);
          if (b.n < 1) {
            b.n = 1 - b.n;
            b.owner = a.i;
            s.event(b.x, b.y - 28, team[a.i], "CAPTURE");
            if (b.home) {
              if (k === 4) s.scores[1 - a.i] = 0;
              else s.scores[a.i] = Math.max(s.scores[1 - a.i] + 1, s.scores[a.i]);
              s.end(a.i);
              return;
            }
          }
        }
      }
      for (let i = packets.length - 1; i >= 0; i--) if (packets[i].travel >= 1) packets.splice(i, 1);
    },
    stats: (i) => "HQ " + nodes[i ? 6 : 0].n + " · " + owned(i).length + " ◆",
    hint: (i) =>
      "我军:" +
      owned(i)
        .map((n) => n.j + "=" + n.n)
        .join(" ") +
      " 敌:" +
      owned(1 - i)
        .map((n) => n.j + "=" + n.n)
        .join(" ") +
      " 中3 敌基地" +
      target(i).j +
      " 充" +
      energy[i],
  };
}
