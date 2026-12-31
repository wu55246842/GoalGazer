import missions from "./missions.json" with { type: "json" };
import { random, clamp } from "./arena.mjs";
import { puzzle } from "./puzzles.mjs";
export const ids = Object.keys(missions);
const actions = [
  "SLIDE",
  "MOVE",
  "TURN",
  "MINE",
  "ROTATE",
  "JUMP",
  "VISIT",
  "MERGE",
  "FLOOD",
  "SHIFT",
  "LEAP",
  "DIVE",
  "STEER",
  "TURN",
  "SWITCH",
  "TRADE",
  "FISH",
  "FIRE",
  "GROW",
  "BUILD",
  "FORTIFY",
  "INTERCEPT",
  "ESCORT",
  "STRIKE",
  "AIM",
  "CURL",
  "SWING",
  "BOWL",
  "THRUST",
  "EXPLORE",
];
const numbered = (s, groups, play, state = () => ({})) => ({
  choices: () => groups().map((v) => ({ action: s.action, id: String(v) })),
  play: (m) => play(+m.id),
  state,
});
const steps = [0, 1, 2, 3];
export function mission(id, seed = 0) {
  const i = ids.indexOf(id);
  const s = {
    i,
    id,
    seed,
    def: missions[id],
    turn: 0,
    rng: random(813271 + i * 6473 + seed * 79),
    action: actions[i],
    value: 0,
    target: 1,
    hp: 5,
    max: 5,
    limit: 12,
    won: false,
  };
  const logic = (i < 10 ? puzzle : i < 15 ? arcade : i < 20 ? business : i < 25 ? defense : physics)(s);
  if (i < 10) {
    s.max = s.limit;
    s.hp = s.max;
  }
  return {
    s,
    pick: logic.pick,
    choices: () => (s.hp > 0 && !s.won && s.turn < s.limit ? logic.choices() : []),
    state: () => ({ goal: s.target, progress: s.value, hp: s.hp, ...logic.state() }),
    play(m) {
      s.turn++;
      s.last = m.id ?? m.to;
      logic.play(m);
      if (i < 10) s.hp = s.limit - s.turn;
      if (s.hp < 0) s.hp = 0;
      return s.action + "  " + s.last + "   ·   " + s.value + " / " + s.target;
    },
  };
}

function arcade(s) {
  const k = s.i - 10,
    { rng } = s;
  s.max = s.hp = [3, 10, 3, 1, 5][k];
  s.limit = [12, 12, 12, 35, 15][k];
  s.target = [10, 12, 6, 6, 15][k];
  s.y = 2;
  s.v = 2;
  s.x = 0;
  s.tail = [33, 32, 31];
  s.food = 15;
  s.route = Array.from({ length: 18 }, (_, j) => {
    const wall = Math.floor(rng() * 5),
      loot = (wall + 1 + Math.floor(rng() * 4)) % 5;
    return k === 0
      ? { gap: 2 + Math.floor(rng() * 4), len: 2 + Math.floor(rng() * 3) }
      : k === 4
        ? { danger: [0, 1, 2, 1, 0, 2, 1, 1, 0, 2, 0, 1, 2, 1, 0][j], power: j % 4 === 2 }
        : { wall, loot, drift: k === 1 ? Math.floor(rng() * 3) - 1 : 0 };
  });
  s.rails = 0;
  s.fire = [10, 23, 41, 57];
  const turn = (d) => s.tail[0] + [-1, 1, -9, 9][d];
  function valid(d) {
    const a = turn(d);
    return (
      a >= 0 &&
      a < 72 &&
      !s.tail.slice(0, -1).includes(a) &&
      !s.fire.includes(a) &&
      Math.abs((a % 9) - (s.tail[0] % 9)) <= 1
    );
  }
  s.rules = [
    "0减速1保持2加速3俯冲。速度1到4。飞行距离速度+2，俯冲仅飞速度+1。落点须在gap到gap+len区间。撞击扣一血。成功10次。",
    "位置0到4，选择目标深度，实际落点=选择+水流drift，边界截断。耗氧1，wall再扣3，loot补4。存活12段。",
    "选航道0至4，单次最多跨两道，wall撞击扣1，loot拾货。收6货物。",
    "九列八行，0左1右2上3下。编号从0起。吃food，避开tail和fire。优先曼哈顿距离最短路线。",
    "0保持，1切换轨道耗1能量，danger是危险轨，2表示两轨均安全。蓝色power补3。能量必须大于0。",
  ][k];
  return numbered(
    s,
    () =>
      k === 0
        ? steps
        : k === 3
          ? steps.filter(valid)
          : k === 4
            ? [0, 1]
            : [0, 1, 2, 3, 4].filter((v) => k === 1 || Math.abs(v - s.y) <= 2),
    (d) => {
      const a = s.route[s.turn - 1];
      s.old = s.y;
      s.hit = false;
      if (k === 0) {
        s.v = clamp(s.v + [-1, 0, 1, 0][d], 1, 4);
        s.x = s.v + (d === 3 ? 1 : 2);
        s.hit = s.x < a.gap || s.x > a.gap + a.len;
        if (!s.hit) s.value++;
      } else if (k === 3) {
        s.previous = s.tail.slice();
        s.tail.unshift(turn(d));
        if (s.tail[0] === s.food) {
          s.value++;
          const legal = Array.from({ length: 72 }, (_, j) => j).filter(
            (j) =>
              !s.tail.includes(j) &&
              !s.fire.includes(j) &&
              Math.abs((j % 9) - (s.tail[0] % 9)) + Math.abs(Math.floor(j / 9) - Math.floor(s.tail[0] / 9)) <
                6,
          );
          s.food = legal[Math.floor(rng() * legal.length)];
        } else s.tail.pop();
      } else if (k === 4) {
        s.old = s.rails;
        s.rails ^= d;
        s.hp -= d;
        if (a.power) s.hp = Math.min(5, s.hp + 3);
        if (a.danger === s.rails) s.hp = 0;
        s.value = s.turn;
      } else {
        s.y = clamp(d + a.drift, 0, 4);
        s.hit = s.y === a.wall;
        if (k === 1) {
          s.hp = Math.min(10, s.hp - 1 + (s.y === a.loot ? 4 : 0) - (s.hit ? 2 : 0));
          s.value = s.turn;
        } else if (s.y === a.loot) s.value++;
      }
      if (s.hit) s.hp--;
      s.won = s.value >= s.target && s.hp > 0;
    },
    () =>
      k === 3
        ? { tail: s.tail, fire: s.fire, food: s.food }
        : { y: s.y, speed: s.v, rail: s.rails, next: s.route.slice(s.turn, s.turn + 4) },
  );
}

function business(s) {
  const k = s.i - 15;
  s.limit = [11, 10, 12, 11, 12][k];
  s.max = s.hp = [9, 20, 9, 8, 10][k];
  s.hp = [7, 10, 9, 4, 8][k];
  s.target = [38, 24, 5, 17, 4][k];
  s.value = k === 0 ? 14 : 0;
  s.stock = [0, 0, 0, 2, 2][k];
  s.forecast = Array.from({ length: 17 }, (_, j) =>
    k === 0
      ? [2, 5, 3, 8, 6, 2, 7, 4, 8, 3, 9][j]
      : k === 3
        ? j % 3 === 1
          ? 2
          : 0
        : 1 + Math.floor(s.rng() * 3),
  );
  s.hist = [];
  s.log = ["BUY", "SELL", "WATER", "REST"];
  s.rules = [
    "0买最多3货，容量6。1全卖。2花2金币补6水。3等。每日耗1水。金币达到38且水>0。",
    "HP鱼群每轮增长forecast，上限20。0捕2，1捕5，2放养加4，3休息。捕到24且留存至少4。",
    "HP为耐热余量。0采3矿，1消耗2矿冶炼2锭，耐热减4。2冷却加6。3耗1矿熔1锭耐热减2。耐热须大于0。",
    "0种2棵，1加4水，2全采收并消耗2水，3给所有树施肥增产2。降雨每天自动补充。采收17果。",
    "氧气每轮消耗1+已有舱数。0加2电，1消耗1电补7氧，2花2电建1舱，3回收加1电补2氧。建4舱且氧气>0。",
  ][k];
  const labels = [
    s.log,
    ["NET 2", "NET 5", "STOCK", "REST"],
    ["MINE", "CAST", "COOL", "SMELT"],
    ["PLANT", "WATER", "PICK", "FEED"],
    ["SOLAR", "O₂", "BUILD", "REUSE"],
  ];
  s.log = labels[k];
  s.bonus = 0;
  return numbered(
    s,
    () =>
      steps.filter(
        (d) =>
          [
            [s.stock < 6 && s.value >= s.forecast[s.turn], s.stock > 0, s.value >= 2, true],
            [s.hp > 2, s.hp > 5, true, true],
            [true, s.stock >= 2, true, s.stock >= 1],
            [s.stock < 8, true, s.stock > 0 && s.hp > 2, true],
            [true, s.stock > 0, s.stock >= 2, true],
          ][k][d],
      ),
    (d) => {
      const f = s.forecast[s.turn - 1];
      s.hist.push([s.value, s.hp, s.stock]);
      if (k === 0) {
        if (!d) {
          const n = Math.min(3, 6 - s.stock, Math.floor(s.value / f));
          s.value -= n * f;
          s.stock += n;
        }
        if (d === 1) {
          s.value += s.stock * f;
          s.stock = 0;
        }
        if (d === 2) {
          s.value -= 2;
          s.hp = Math.min(9, s.hp + 6);
        }
        s.hp--;
      } else if (k === 1) {
        const catchN = [2, 5, 0, 0][d];
        s.value += catchN;
        s.hp = Math.min(20, s.hp + f - catchN + (d === 2 ? 4 : 0));
      } else if (k === 2) {
        s.stock += [3, -2, 0, -1][d];
        s.value += [0, 2, 0, 1][d];
        s.hp = Math.min(9, s.hp + [0, -4, 6, -2][d]);
      } else if (k === 3) {
        if (!d) s.stock += 2;
        if (d === 1) s.hp += 4;
        if (d === 2) {
          s.value += s.stock + s.bonus;
          s.stock = s.bonus = 0;
          s.hp -= 2;
        }
        if (d === 3) s.bonus += 2;
        s.hp = Math.min(8, s.hp + f);
      } else {
        s.stock += [2, -1, -2, 1][d];
        s.hp = Math.min(10, s.hp + [0, 7, 0, 2][d]) - 1 - s.value;
        if (d === 2) s.value++;
      }
      s.won = s.value >= s.target && s.hp > 0 && (k !== 1 || s.hp >= 4);
    },
    () => ({
      stock: s.stock,
      bonus: s.bonus,
      forecast: s.forecast.slice(s.turn, s.turn + 4),
      actions: s.log,
    }),
  );
}

function defense(s) {
  const k = s.i - 20;
  s.max = s.hp = [8, 6, 12, 10, 5][k];
  s.limit = [13, 10, 10, 12, 11][k];
  s.target = [13, 10, 10, 3, 7][k];
  s.ammo = 4;
  s.foes = [];
  s.posts = [0, 0, 0];
  s.nests = [4, 5, 4];
  let key = 1;
  function spawn() {
    const n = k === 1 ? 2 : k === 0 ? 1 : k === 3 ? Number(s.turn % 2 === 0) : 1;
    for (let j = 0; j < n; j++) {
      let lane = k === 2 ? s.turn + 3 : Math.floor(s.rng() * 3);
      if (k === 3) {
        const active = steps.filter((i) => s.nests[i] > 0);
        lane = active[Math.floor(s.rng() * active.length)] ?? 0;
      }
      s.foes.push({
        key: key++,
        lane,
        hp: k === 0 ? 2 + (s.turn % 3) : k === 2 ? 1 + Math.floor(s.rng() * 3) : 1,
        dist: k === 2 ? 4 : k === 1 ? 4 + (j % 2) : 6,
        speed: k === 4 ? 1 + Math.floor(s.rng() * 3) : 1,
      });
    }
  }
  for (let j = 0; j < 3; j++) {
    spawn();
    s.foes.forEach((a) => a.dist--);
  }
  s.rules = [
    "0到2在该路加一座永久弩塔，每轮对本路最前一只造成塔数伤害。3全部伤1，奇数回合额外冰冻。守13轮。",
    "选导弹key，清除与目标距离差和车道差之和<=1的全部导弹。到达0扣1。守10轮。",
    "0修复3，1清除最近伏兵，2全体伤1，3本轮开盾挡伤。dist到0承受对应hp伤害。护送10轮。",
    "0到2向该巢穴开炮伤2，3清场，4装填4弹。攻击和清场均需一弹，敌群到达扣3血。摧毁三巢。",
    "选择目标key击毁一架无人机，每枪耗1弹，0重装4弹。每步dist减speed，逃走扣1，击落7架。",
  ][k];
  return numbered(
    s,
    () =>
      k === 1
        ? s.foes.map((a) => a.key)
        : k === 4
          ? [0, ...(s.ammo ? s.foes.map((a) => a.key) : [])]
          : k === 3
            ? [4, ...(s.ammo ? steps.filter((a) => a === 3 || s.nests[a] > 0) : [])]
            : steps,
    (d) => {
      s.before = s.foes.map((a) => ({ ...a }));
      s.targeted = d;
      s.blast = [];
      if (k === 0) {
        if (d < 3) s.posts[d]++;
        for (let i = 0; i < 3; i++) {
          const a = s.foes.filter((a) => a.lane === i).sort((a, b) => a.dist - b.dist)[0];
          if (a) a.hp -= s.posts[i];
        }
        if (d === 3) for (let a of s.foes) a.hp--;
      } else if (k === 1) {
        const a = s.foes.find((a) => a.key === d);
        for (const b of s.foes) if (Math.abs(b.dist - a.dist) + Math.abs(a.lane - b.lane) <= 1) b.hp = 0;
      } else if (k === 2) {
        if (!d) s.hp = Math.min(12, s.hp + 3);
        if (d === 1 && s.foes.length) s.foes[0].hp = 0;
        if (d === 2) s.foes.forEach((a) => a.hp--);
      } else if (k === 3) {
        if (d === 4) s.ammo = 4;
        else {
          s.ammo--;
          if (d === 3) s.foes.forEach((a) => (a.hp = 0));
          else s.nests[d] = Math.max(0, s.nests[d] - 2);
        }
      } else if (d === 0) s.ammo = 4;
      else {
        s.ammo--;
        s.foes.find((a) => a.key === d).hp = 0;
        s.value++;
      }
      s.foes = s.foes.filter((a) => {
        if (a.hp <= 0) {
          s.blast.push(a);
          return false;
        }
        a.dist -= k === 0 && d === 3 && s.turn % 2 === 1 ? 0 : a.speed;
        if (a.dist <= 0) {
          if (k !== 2 || d !== 3) s.hp -= k === 3 ? 3 : a.hp;
          return false;
        }
        return true;
      });
      if (k === 3) s.value = s.nests.filter((n) => !n).length;
      else if (k !== 4) s.value = s.turn;
      s.won = s.value >= s.target && s.hp > 0;
      if (!s.won) spawn();
    },
    () => ({
      enemies: s.foes,
      towers: k === 0 ? s.posts : undefined,
      nests: k === 3 ? s.nests : undefined,
      ammo: k >= 3 ? s.ammo : undefined,
    }),
  );
}

function physics(s) {
  const k = s.i - 25;
  s.limit = [6, 14, 8, 12, 10][k];
  s.target = [7, 3, 18, 1, 3][k];
  s.max = s.hp = k === 3 ? 17 : k === 4 ? 10 : s.limit;
  s.lane = [];
  s.rock = [];
  s.round = 0;
  s.x = 0;
  s.y = 42;
  s.v = 1;
  s.wind = 0;
  s.armor = 0;
  s.rooms = Array.from({ length: 12 }, (_, i) => [
    i % 3 === 1 ? "key" : "trap",
    i % 3 === 2 ? "armor" : "potion",
    i % 3 === 0 ? "key" : "guard",
  ]);
  function rack() {
    s.pins = Array.from({ length: 10 }, (_, j) => {
      const row = Math.floor((Math.sqrt(1 + 8 * j) - 1) / 2);
      return { x: 632 + row * 33, y: 270 + (j - (row * (row + 1)) / 2 - row / 2) * 43, alive: true };
    });
  }
  rack();
  s.rules = [
    "0到8投壶。编号除3取整得到轻中重力度，余数为左弯/直/右弯。目标(640,270)，距中心<36得3分，<76得2，<122得1。碰撞会移动旧壶。",
    "球洞距离160/220/290。0推杆+10，1铁杆+50，2木杆+100，3轻击+30，越洞反弹。落到距洞口40的水塘回原位，60的沙坑下次减10。完成3洞。",
    "0到8选择落点列，撞倒相邻球瓶。三角形10个瓶，全倒自动换架，累计倒18瓶。",
    "位置x，离地y，下落速度v，风wind。0滑行，1主推，2向左，3向右。每步v加1，主推减3，侧推减1，v最小1。x加风再侧移3格。落地时|x|<=3，速度<=4。油耗0/2/1/1。",
    "选0左1中2右。key得1钥匙扣3血，trap扣4，guard扣2，potion加4，armor加3盾。集齐3把钥匙。",
  ][k];
  return numbered(
    s,
    () => Array.from({ length: [9, 4, 9, 4, 3][k] }, (_, i) => i),
    (d) => {
      s.oldX = s.x;
      s.oldY = s.y;
      s.track = [];
      s.path = d;
      if (k === 0) {
        let x = 60,
          y = 270,
          vx = 11.32 + (Math.floor(d / 3) - 1) * 1.25,
          vy = ((d % 3) - 1) * 2.2 + s.wind * 0.5;
        let stone = { x, y, vx, vy };
        s.rock.push(stone);
        s.oldRock = s.rock.map((a) => ({ ...a }));
        for (let j = 0; j < 235; j++) {
          for (const a of s.rock) {
            a.x += a.vx;
            a.y += a.vy;
            a.vx *= 0.981;
            a.vy *= 0.981;
            for (const b of s.rock) {
              if (a === b) continue;
              const r = Math.hypot(a.x - b.x, a.y - b.y) || 1;
              if (r < 39) {
                const dx = (b.x - a.x) / r,
                  dy = (b.y - a.y) / r,
                  dot = dx * (a.vx - b.vx) + dy * (a.vy - b.vy);
                if (dot > 0) {
                  a.vx -= dot * dx;
                  a.vy -= dot * dy;
                  b.vx += dot * dx;
                  b.vy += dot * dy;
                }
              }
            }
          }
          s.track.push([stone.x, stone.y]);
        }
        for (let a of s.rock) a.vx = a.vy = 0;
        s.value = s.rock.reduce((v, a) => {
          let r = Math.hypot(a.x - 640, a.y - 270);
          return v + (r < 36 ? 3 : r < 76 ? 2 : r < 122 ? 1 : 0);
        }, 0);
        s.wind = (s.turn % 3) - 1;
      } else if (k === 1) {
        const hole = [160, 220, 290][s.value];
        const land = s.x + Math.max(10, [10, 50, 100, 30][d] - (hole - s.x === 60 ? 10 : 0));
        s.x = hole - land === 40 ? s.x : hole - Math.abs(hole - land);
        s.dist = hole;
        s.endX = s.x;
        if (s.x === hole) {
          s.value++;
          s.x = 0;
        }
      } else if (k === 2) {
        s.oldPins = s.pins.map((a) => ({ ...a }));
        const hit = [];
        for (const p of s.pins) {
          const y = 270 + (d - 4) * 23 + (d - 4) * 0.053 * (p.x - 650);
          if (
            p.alive &&
            (Math.abs(p.y - y) < 31 ||
              hit.some((a) => a.x < p.x && Math.abs(p.y - a.y) < 24 && p.x - a.x <= 34))
          ) {
            p.alive = false;
            hit.push(p);
            s.value++;
          }
        }
        if (!s.pins.some((p) => p.alive)) rack();
      } else if (k === 3) {
        s.hp -= [0, 2, 1, 1][d];
        s.v = Math.max(1, s.v + 1 - [0, 3, 1, 1][d]);
        s.y -= s.v;
        s.x += s.wind + [0, 0, -3, 3][d];
        s.wind = [1, -1, 1, 0, -1][s.turn % 5];
        if (s.y <= 0) {
          if (Math.abs(s.x) <= 3 && s.v <= 4) s.value = 1;
          else s.hp = 0;
        }
      } else {
        const card = s.rooms[s.turn - 1][d];
        s.lane.push(d);
        if (card === "potion") s.hp = Math.min(s.max, s.hp + 4);
        else if (card === "armor") s.armor += 3;
        else {
          const damage = { key: 3, trap: 4, guard: 2 }[card];
          s.hp -= Math.max(0, damage - s.armor);
          s.armor = Math.max(0, s.armor - damage);
          if (card === "key") s.value++;
        }
      }
      if (k < 3) s.hp--;
      s.won = s.value >= s.target && (k < 3 || s.hp > 0);
    },
    () =>
      k === 0
        ? { stones: s.rock.map((a) => [Math.round(a.x), Math.round(a.y)]), wind: s.wind }
        : k === 1
          ? { hole: [160, 220, 290][s.value], x: s.x }
          : k === 2
            ? { pins: s.pins.filter((a) => a.alive).map((a) => [a.x, a.y]) }
            : k === 3
              ? { x: s.x, y: s.y, v: s.v, wind: s.wind }
              : { armor: s.armor, rooms: s.rooms.slice(s.turn, s.turn + 3) },
  );
}
