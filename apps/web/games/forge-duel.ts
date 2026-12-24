import { dot, glow, mount, sky, text, type Brush, type Challenge } from "./rounds";

// Both machines face inward. Draw rear joints first, then armor and the cannon.
function mech(c: Brush, x: number, y: number, enemy: boolean, bob: number) {
  const light = enemy ? "#ff875d" : "#71eeff";
  const paint = enemy ? "#b73324" : "#268fae";
  const plate = enemy ? "#e05228" : "#3eb9cf";
  const edge = enemy ? "#592026" : "#183b56";
  c.save();
  c.translate(x, y);
  c.scale(enemy ? -1 : 1, 1);
  function shape(path: string, color: string) {
    const form = new Path2D(path);
    c.fillStyle = color;
    c.fill(form);
    c.lineWidth = 3;
    c.strokeStyle = "#181528";
    c.stroke(form);
  }
  c.fillStyle = "#110f1aca";
  c.beginPath();
  c.ellipse(0, 2, 114, 15, 0, 0, Math.PI * 2);
  c.fill();
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape("M10 -97 H54 L69 -54 L56 -25 H24 L30 -54 Z", "#1a2131");
    shape("M25 -57 L49 -70 L72 -54 L68 -18 L21 -20 Z", side === 1 ? paint : edge);
    shape("M19 -25 L72 -25 L93 -12 L91 -2 H13 Z", "#343341");
    c.fillStyle = light;
    c.fillRect(23, -15, 37, 4);
    dot(c, 48, -54, 12, "#161b2b");
    dot(c, 48, -54, 7, "#78849a");
    c.restore();
  }
  c.translate(0, bob);
  shape("M-56 -98 L-38 -148 H44 L60 -96 L32 -78 H-40 Z", "#191e31");
  shape("M-76 -170 L-40 -194 H35 L73 -160 L52 -114 L17 -93 L-46 -111 Z", paint);
  shape("M-36 -175 L41 -187 L71 -159 L50 -121 L-9 -127 Z", plate);
  shape("M-40 -191 L-23 -233 L25 -237 L53 -210 L43 -178 L-16 -174 Z", enemy ? "#62232a" : "#2c5465");
  shape("M-32 -219 L16 -223 L55 -212 L49 -191 L4 -189 L-27 -193 Z", "#0b1826");
  c.fillStyle = light;
  c.fillRect(4, -209, 37, 8);
  glow(c, 25, -204, 32, light + "9e");
  shape(
    enemy
      ? "M-32 -214 L-59 -256 L-18 -233 L12 -232 L30 -265 L41 -228 L23 -214 Z"
      : "M-38 -218 L-45 -252 L-26 -231 L22 -239 L45 -219 L-9 -212 Z",
    plate,
  );
  shape("M-75 -173 L-52 -127 L-85 -66 L-111 -85 L-103 -154 Z", edge);
  shape("M-106 -165 L-89 -204 L-31 -197 L-15 -167 L-44 -133 L-103 -140 Z", paint);
  shape("M-94 -164 L-82 -188 L-46 -181 L-39 -163 L-53 -151 Z", plate);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = "#242335";
    c.fillRect(-96 + i * 10, -128, 5, 17);
  }
  shape("M27 -157 L58 -163 L86 -130 L73 -96 L27 -92 L1 -120 Z", edge);
  shape("M64 -153 H139 V-113 H73 Z", "#343244");
  shape("M116 -158 H150 V-109 H116 Z", paint);
  c.fillStyle = light;
  c.fillRect(144, -145, 7, 24);
  c.fillRect(69, -142, 39, 5);
  dot(c, 46, -127, 30, "#0d1b2b");
  dot(c, 46, -127, 24, plate);
  dot(c, 46, -127, 17, edge);
  dot(c, 46, -127, 9, light);
  glow(c, 46, -127, 26, light);
  c.restore();
}

const weapons = {
  PULSE: { name: "速射", damage: 5, energy: 1, block: 0 },
  GUARD: { name: "护盾", damage: 0, energy: 2, block: 10 },
  CANNON: { name: "重炮", damage: 14, energy: -3, block: 0 },
};
type Weapon = keyof typeof weapons;
function duel(): Challenge {
  const attacks =
    Math.random() < 0.5 ? [4, 10, 0, 13, 5, 9, 0, 14, 4, 12] : [9, 3, 12, 0, 5, 10, 6, 13, 0, 12];
  let hp = 24,
    armor = 50,
    power = 1,
    step = 0,
    dealt = 0,
    taken = 0;
  let last: Weapon | undefined;
  return {
    title: "熔炉机甲",
    english: "FORGE DUEL",
    accent: "#ffb575",
    limit: attacks.length,
    goal: "速射造成 5 伤害并蓄能 1，护盾抵挡 10 并蓄能 2，重炮消耗 3 能量造成 14 伤害。",
    rules:
      "十回合内消灭守卫。每回合先手行动，击破敌人后不受反击。incoming 是当前敌方伤害，next 是下一回合伤害。护盾只持续本回合，能量上限 5。根据伤害预告合理安排防御、速射与重炮。",
    stats: () => ["装甲", hp, 24, "能量", power],
    state: () => ({
      hp,
      enemyHp: armor,
      energy: power,
      weapons,
      incoming: attacks[step],
      next: attacks[step + 1] ?? null,
    }),
    choices: () =>
      hp > 0
        ? Object.keys(weapons)
            .filter((k) => k !== "CANNON" || power >= 3)
            .map((action) => ({ action }))
        : [],
    play({ action }) {
      last = action as Weapon;
      const weapon = weapons[last];
      power = Math.min(5, power + weapon.energy);
      dealt = Math.min(armor, weapon.damage);
      armor -= dealt;
      taken = armor ? Math.min(hp, Math.max(0, attacks[step] - weapon.block)) : 0;
      hp -= taken;
      step++;
      return `${weapon.name} · 造成 ${dealt} 伤害，承受 ${taken} 伤害`;
    },
    won: () => armor === 0,
    score: () => (50 - armor) * 10 + (armor === 0 ? hp * 10 : 0),
    draw(c, t, p) {
      sky(c, "#251936", "#fa7944");
      glow(c, 428, 266, 320, "#fea544b0");
      dot(c, 426, 230, 92, "#ffcca3");
      for (let layer = 0; layer < 3; layer++) {
        c.fillStyle = ["#a84645", "#622e42", "#35223b"][layer];
        c.beginPath();
        c.moveTo(0, 410);
        for (let i = 0; i <= 36; i++) {
          const v = 250 + layer * 55 + Math.sin(i * 7 + layer) * 32 - Math.abs(i - 17) * 4;
          c.lineTo(i * 24, v);
          c.lineTo(i * 24 + 12, v);
        }
        c.lineTo(850, 440);
        c.lineTo(0, 440);
        c.fill();
      }
      for (let i = 0; i < 32; i++) {
        const x = (i * 121) % 840,
          y = 420 - ((i * 31 + t * 37) % 275);
        glow(c, x, y, 6, "#ff933e");
        dot(c, x, y, 1.5, "#ffdd8c");
      }
      c.fillStyle = "#141624";
      c.fillRect(0, 408, 840, 138);
      c.fillStyle = "#ad5a47";
      c.fillRect(0, 409, 840, 4);
      for (let i = 0; i < 12; i++) {
        c.fillStyle = "#282333";
        c.fillRect(i * 72, 415, 68, 28);
        c.fillStyle = "#ff9358";
        c.fillRect(i * 72 + 16, 425, 36, 3);
      }
      for (const enemy of [false, true]) {
        const x = enemy ? 654 : 186;
        const light = enemy ? "#ff986b" : "#81ebff";
        const life = enemy ? armor : hp;
        text(c, (enemy ? "赤岩守卫   " : "蓝焰号   ") + life + (enemy ? " / 50" : " / 24"), x, 43, 24, light);
        c.fillStyle = "#190f23";
        c.fillRect(x - 134, 68, 268, 15);
        c.fillStyle = light;
        c.fillRect(x - 134, 68, (268 * life) / (enemy ? 50 : 24), 15);
        const kick = enemy ? (dealt ? 10 : 0) : taken ? -9 : 0;
        mech(c, x + kick * Math.sin(7 * p) * (1 - p), 412, enemy, Math.sin(t * 2 + (enemy ? 0 : 3)) * 3);
      }
      text(c, "敌方预告", 420, 52, 20, "#fedfc3");
      text(c, attacks[step] ? "攻击 " + attacks[step] : "蓄力", 420, 89, 28, "#fff2cf");
      if (last && p < 1) {
        const first = p < 0.5;
        const beam = first ? "#86f1ff" : "#ff854b";
        if ((first && dealt) || (!first && attacks[step - 1] && armor)) {
          c.save();
          c.strokeStyle = beam;
          c.lineWidth = 9;
          c.shadowColor = beam;
          c.shadowBlur = 18;
          c.beginPath();
          c.moveTo(337, 278);
          c.lineTo(503, 278);
          c.stroke();
          c.restore();
          text(c, "−" + (first ? dealt : taken), first ? 624 : 189, 110, 32, "#fff");
        }
        if (last === "GUARD") {
          c.strokeStyle = "#83eeff";
          c.lineWidth = 6;
          c.beginPath();
          c.arc(225, 281, 155, -1.1, 1.1);
          c.stroke();
        }
      }
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i < power ? "#6de3ed" : "#43384a";
        c.fillRect(72 + i * 46, 103, 38, 10);
      }
      (Object.keys(weapons) as Weapon[]).forEach((key, i) => {
        const x = 147 + i * 273;
        const active = last === key;
        c.fillStyle = active ? "#82432c" : "#29283c";
        c.beginPath();
        c.roundRect(x - 122, 465, 244, 59, 10);
        c.fill();
        text(
          c,
          weapons[key].name + "  " + ["+1 能量", "+2 能量", "−3 能量"][i],
          x,
          494,
          24,
          active ? "#fff3cb" : i === 2 && power < 3 ? "#817a8b" : "#edeaff",
        );
      });
    },
  };
}
mount(duel);
