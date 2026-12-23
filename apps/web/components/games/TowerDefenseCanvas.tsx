"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import {
  ActionExecutionResult,
  GameEngineHandle,
  GameTelemetry,
} from "./types";

interface TowerBlueprint {
  key: string;
  name: string;
  cost: number;
  range: number;
  damage: number;
  fireRate: number; // shots per second
  color: string;
  splash?: number;
  slow?: number;
  chain?: number;
  role: string;
}

interface BuildSlot {
  id: string;
  x: number;
  y: number;
  coverageScore: number; // precomputed path coverage score 1-10
}

interface PlacedTower {
  id: string;
  slotId: string;
  x: number;
  y: number;
  typeKey: string;
  level: number;
  cooldown: number;
  angle: number;
  totalSpent: number;
  flashTimer: number;
}

interface Enemy {
  id: number;
  name: string;
  kind: "normal" | "fast" | "tank" | "boss";
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  pathIndex: number;
  progress: number; // 0..1 overall progress
  slowTimer: number;
  radius: number;
  color: string;
}

interface Projectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: number;
  speed: number;
  damage: number;
  color: string;
  splash: number;
  slow: number;
  chain: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface RoguelikeCard {
  id: string;
  title: string;
  desc: string;
  effect: "dmg" | "speed" | "range" | "gold" | "heal" | "slow_aura";
  value: number;
}

interface TDThemeConfig {
  title: string;
  maxWaves: number;
  startGold: number;
  startHp: number;
  isometric: boolean;
  hasHero: boolean;
  hasRoguelikeCards: boolean;
  hasOverclock: boolean;
  bgColors: string[];
  pathColor: string;
  pathBorder: string;
  gridColor: string;
  towers: TowerBlueprint[];
  enemyNames: {
    normal: string;
    fast: string;
    tank: string;
    boss: string;
  };
  waypoints: Array<{ x: number; y: number }>;
  slots: Array<{ id: string; x: number; y: number }>;
  biomes?: Array<{ name: string; bg: string; path: string; accent: string }>;
}

const CANVAS_W = 860;
const CANVAS_H = 520;

function getTDTheme(gameId: string): TDThemeConfig {
  switch (gameId) {
    case "princeton-td":
      return {
        title: "Princeton Tower Defense",
        maxWaves: 26,
        startGold: 220,
        startHp: 20,
        isometric: false,
        hasHero: true,
        hasRoguelikeCards: false,
        hasOverclock: false,
        bgColors: ["#132a1d", "#0e2017"],
        pathColor: "#8c6d46",
        pathBorder: "#5c4529",
        gridColor: "rgba(255,255,255,0.05)",
        biomes: [
          { name: "校园草原", bg: "#142c1e", path: "#8f714a", accent: "#4ade80" },
          { name: "幽暗沼泽", bg: "#152524", path: "#576852", accent: "#2dd4bf" },
          { name: "烈日沙漠", bg: "#2e2214", path: "#b3874c", accent: "#fbbf24" },
          { name: "寒冬雪原", bg: "#162436", path: "#7c94ad", accent: "#38bdf8" },
          { name: "熔岩火山", bg: "#2b1313", path: "#6e382e", accent: "#f97316" },
        ],
        towers: [
          { key: "archer", name: "迅捷箭塔", cost: 55, range: 138, damage: 22, fireRate: 2.3, color: "#4ade80", role: "低费高攻速单体" },
          { key: "frost", name: "寒冰法塔", cost: 80, range: 125, damage: 16, fireRate: 1.4, color: "#38bdf8", slow: 0.48, role: "减速控场" },
          { key: "mortar", name: "重型迫击炮", cost: 115, range: 155, damage: 52, fireRate: 0.75, color: "#f97316", splash: 62, role: "大范围AOE清群" },
          { key: "arcane", name: "奥术尖塔", cost: 145, range: 165, damage: 46, fireRate: 1.5, color: "#c084fc", chain: 3, role: "高伤连锁闪电" },
        ],
        enemyNames: { normal: "哥布林", fast: "迅捷斥候", tank: "重甲巨魔", boss: "远古龙领主" },
        waypoints: [
          { x: 0, y: 110 },
          { x: 220, y: 110 },
          { x: 220, y: 390 },
          { x: 460, y: 390 },
          { x: 460, y: 130 },
          { x: 690, y: 130 },
          { x: 690, y: 360 },
          { x: 860, y: 360 },
        ],
        slots: [
          { id: "S0", x: 130, y: 185 },
          { id: "S1", x: 130, y: 315 },
          { id: "S2", x: 300, y: 185 },
          { id: "S3", x: 300, y: 315 },
          { id: "S4", x: 380, y: 250 },
          { id: "S5", x: 380, y: 455 },
          { id: "S6", x: 540, y: 215 },
          { id: "S7", x: 540, y: 345 },
          { id: "S8", x: 615, y: 265 },
          { id: "S9", x: 765, y: 220 },
          { id: "S10", x: 765, y: 435 },
          { id: "S11", x: 575, y: 65 },
        ],
      };

    case "sentinel-grid":
      return {
        title: "Sentinel Grid",
        maxWaves: 50,
        startGold: 240,
        startHp: 25,
        isometric: false,
        hasHero: false,
        hasRoguelikeCards: false,
        hasOverclock: true,
        bgColors: ["#070b18", "#0b1126"],
        pathColor: "#14223d",
        pathBorder: "#06b6d4",
        gridColor: "rgba(6, 182, 212, 0.08)",
        towers: [
          { key: "pulse", name: "脉冲炮台", cost: 50, range: 135, damage: 20, fireRate: 3.1, color: "#22d3ee", role: "高频连射清小怪" },
          { key: "cryo", name: "低温矩阵", cost: 75, range: 130, damage: 14, fireRate: 1.6, color: "#60a5fa", slow: 0.52, role: "群怪减速矩阵" },
          { key: "arc", name: "连锁电弧", cost: 110, range: 148, damage: 34, fireRate: 1.7, color: "#a855f7", chain: 4, role: "4目标电弧跳弹" },
          { key: "nova", name: "超新星炮", cost: 150, range: 165, damage: 68, fireRate: 0.85, color: "#f43f5e", splash: 75, role: "毁灭性AOE核爆" },
        ],
        enemyNames: { normal: "纳米虫群", fast: "闪光无人机", tank: "重型机甲", boss: "矩阵母舰" },
        waypoints: [
          { x: 0, y: 260 },
          { x: 160, y: 260 },
          { x: 160, y: 95 },
          { x: 430, y: 95 },
          { x: 430, y: 425 },
          { x: 680, y: 425 },
          { x: 680, y: 210 },
          { x: 860, y: 210 },
        ],
        slots: [
          { id: "S0", x: 90, y: 185 },
          { id: "S1", x: 245, y: 175 },
          { id: "S2", x: 245, y: 310 },
          { id: "S3", x: 350, y: 175 },
          { id: "S4", x: 350, y: 310 },
          { id: "S5", x: 515, y: 180 },
          { id: "S6", x: 515, y: 340 },
          { id: "S7", x: 600, y: 260 },
          { id: "S8", x: 600, y: 135 },
          { id: "S9", x: 760, y: 300 },
          { id: "S10", x: 760, y: 125 },
          { id: "S11", x: 305, y: 420 },
        ],
      };

    case "crystal-core":
      return {
        title: "晶核守线",
        maxWaves: 20,
        startGold: 210,
        startHp: 20,
        isometric: false,
        hasHero: false,
        hasRoguelikeCards: false,
        hasOverclock: false,
        bgColors: ["#0c162b", "#101f3d"],
        pathColor: "#1d3557",
        pathBorder: "#38bdf8",
        gridColor: "rgba(56, 189, 248, 0.07)",
        towers: [
          { key: "rapid", name: "连射晶塔", cost: 50, range: 138, damage: 21, fireRate: 2.6, color: "#38bdf8", role: "廉价高频输出" },
          { key: "ice", name: "寒冰晶塔", cost: 70, range: 132, damage: 15, fireRate: 1.4, color: "#818cf8", slow: 0.5, role: "范围冰霜减速" },
          { key: "cannon", name: "重炮晶塔", cost: 115, range: 160, damage: 58, fireRate: 0.8, color: "#fbbf24", splash: 68, role: "重火力爆破AOE" },
        ],
        enemyNames: { normal: "蚀能小兵", fast: "虚空猎犬", tank: "晶甲卫士", boss: "深渊巨兽" },
        waypoints: [
          { x: 0, y: 95 },
          { x: 700, y: 95 },
          { x: 700, y: 255 },
          { x: 160, y: 255 },
          { x: 160, y: 425 },
          { x: 860, y: 425 },
        ],
        slots: [
          { id: "S0", x: 140, y: 175 },
          { id: "S1", x: 280, y: 175 },
          { id: "S2", x: 420, y: 175 },
          { id: "S3", x: 560, y: 175 },
          { id: "S4", x: 630, y: 175 },
          { id: "S5", x: 240, y: 340 },
          { id: "S6", x: 380, y: 340 },
          { id: "S7", x: 520, y: 340 },
          { id: "S8", x: 660, y: 340 },
          { id: "S9", x: 775, y: 185 },
          { id: "S10", x: 775, y: 340 },
        ],
      };

    case "moyu-defense":
      return {
        title: "摸鱼保卫战",
        maxWaves: 18,
        startGold: 220,
        startHp: 18,
        isometric: true,
        hasHero: true,
        hasRoguelikeCards: false,
        hasOverclock: false,
        bgColors: ["#17212b", "#1e293b"],
        pathColor: "#334155",
        pathBorder: "#94a3b8",
        gridColor: "rgba(255,255,255,0.06)",
        towers: [
          { key: "plant", name: "绿萝盆栽", cost: 50, range: 135, damage: 22, fireRate: 2.3, color: "#10b981", role: "护眼光合连射" },
          { key: "coffee", name: "冰美式机", cost: 75, range: 130, damage: 17, fireRate: 1.5, color: "#f59e0b", slow: 0.5, role: "泼洒冰美式减速" },
          { key: "headset", name: "降噪耳机", cost: 105, range: 150, damage: 34, fireRate: 1.6, color: "#38bdf8", chain: 3, role: "屏蔽老板连锁声波" },
          { key: "toilet", name: "带薪如厕", cost: 135, range: 155, damage: 58, fireRate: 0.85, color: "#f472b6", splash: 68, role: "摸鱼核爆AOE" },
        ],
        enemyNames: { normal: "KPI考核", fast: "临时改需求", tank: "周报催交", boss: "老板巡视" },
        waypoints: [
          { x: 0, y: 140 },
          { x: 260, y: 140 },
          { x: 260, y: 380 },
          { x: 560, y: 380 },
          { x: 560, y: 140 },
          { x: 860, y: 140 },
        ],
        slots: [
          { id: "S0", x: 150, y: 220 },
          { id: "S1", x: 150, y: 340 },
          { id: "S2", x: 350, y: 200 },
          { id: "S3", x: 350, y: 300 },
          { id: "S4", x: 470, y: 200 },
          { id: "S5", x: 470, y: 300 },
          { id: "S6", x: 410, y: 450 },
          { id: "S7", x: 660, y: 220 },
          { id: "S8", x: 660, y: 330 },
          { id: "S9", x: 750, y: 220 },
        ],
      };

    case "barrens-outpost":
    default:
      return {
        title: "荒原哨站 · 肉鸽卡牌",
        maxWaves: 24,
        startGold: 220,
        startHp: 22,
        isometric: false,
        hasHero: false,
        hasRoguelikeCards: true,
        hasOverclock: false,
        bgColors: ["#221811", "#18100b"],
        pathColor: "#5c4028",
        pathBorder: "#d97706",
        gridColor: "rgba(234, 179, 8, 0.06)",
        towers: [
          { key: "mg", name: "哨塔机枪", cost: 45, range: 138, damage: 20, fireRate: 2.8, color: "#eab308", role: "高频扫射" },
          { key: "cryo", name: "液氮喷塔", cost: 75, range: 128, damage: 15, fireRate: 1.4, color: "#38bdf8", slow: 0.5, role: "冰冻控制" },
          { key: "flame", name: "烈焰喷射", cost: 105, range: 125, damage: 44, fireRate: 1.2, color: "#f97316", splash: 65, role: "近距炽热AOE" },
          { key: "rail", name: "荒原轨道炮", cost: 145, range: 185, damage: 76, fireRate: 0.85, color: "#ef4444", chain: 2, role: "超远穿透重狙" },
        ],
        enemyNames: { normal: "荒原掠夺者", fast: "沙暴摩托", tank: "装甲战车", boss: "废土霸主" },
        waypoints: [
          { x: 0, y: 380 },
          { x: 200, y: 380 },
          { x: 200, y: 120 },
          { x: 430, y: 120 },
          { x: 430, y: 380 },
          { x: 660, y: 380 },
          { x: 660, y: 160 },
          { x: 860, y: 160 },
        ],
        slots: [
          { id: "S0", x: 115, y: 295 },
          { id: "S1", x: 290, y: 210 },
          { id: "S2", x: 290, y: 340 },
          { id: "S3", x: 355, y: 260 },
          { id: "S4", x: 520, y: 210 },
          { id: "S5", x: 520, y: 310 },
          { id: "S6", x: 580, y: 140 },
          { id: "S7", x: 745, y: 245 },
          { id: "S8", x: 745, y: 350 },
          { id: "S9", x: 315, y: 65 },
        ],
      };
  }
}

function computeSlotCoverage(
  x: number,
  y: number,
  waypoints: Array<{ x: number; y: number }>
): number {
  let covered = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const px = a.x + ((b.x - a.x) * s) / steps;
      const py = a.y + ((b.y - a.y) * s) / steps;
      if (Math.hypot(px - x, py - y) <= 145) {
        covered++;
      }
    }
  }
  return Math.max(1, Math.min(10, Math.round(covered / 3.5)));
}

const ROGUELIKE_POOL: RoguelikeCard[] = [
  { id: "c_dmg", title: "狂暴弹药", desc: "全部防御塔攻击力 +22%", effect: "dmg", value: 0.22 },
  { id: "c_spd", title: "超频装填", desc: "全部防御塔攻速 +20%", effect: "speed", value: 0.2 },
  { id: "c_rng", title: "鹰眼校准", desc: "全部防御塔射程 +16%", effect: "range", value: 0.16 },
  { id: "c_gold", title: "空投物资", desc: "立即获得 +140 金币补给", effect: "gold", value: 140 },
  { id: "c_heal", title: "装甲修复", desc: "恢复基地 5 点生命并获 +50 金币", effect: "heal", value: 5 },
  { id: "c_slow", title: "电磁沙暴", desc: "敌人全局移动速度永久 -10%", effect: "slow_aura", value: 0.1 },
];

function drawRandomCards(): RoguelikeCard[] {
  const copy = [...ROGUELIKE_POOL];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

interface TowerDefenseCanvasProps {
  gameId: string;
  isRunning: boolean;
  speedMultiplier: number;
  onTelemetry: (t: GameTelemetry) => void;
}

export const TowerDefenseCanvas = forwardRef<
  GameEngineHandle,
  TowerDefenseCanvasProps
>(function TowerDefenseCanvas(
  { gameId, isRunning, speedMultiplier, onTelemetry },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runningRef = useRef(isRunning);
  const speedRef = useRef(speedMultiplier);
  runningRef.current = isRunning;
  speedRef.current = speedMultiplier;

  const theme = getTDTheme(gameId);

  const stateRef = useRef({
    status: "idle" as "idle" | "running" | "gameover" | "victory",
    wave: 1,
    gold: theme.startGold,
    hp: theme.startHp,
    maxHp: theme.startHp,
    score: 0,
    kills: 0,
    towers: [] as PlacedTower[],
    enemies: [] as Enemy[],
    projectiles: [] as Projectile[],
    particles: [] as Particle[],
    texts: [] as FloatingText[],
    spawnQueue: [] as Array<"normal" | "fast" | "tank" | "boss">,
    spawnTimer: 0.6,
    waveBreakTimer: 0,
    nextEnemyId: 1,
    nextTowerId: 1,
    hero: {
      x: theme.waypoints[2]?.x ?? 320,
      y: theme.waypoints[2]?.y ?? 260,
      tx: theme.waypoints[2]?.x ?? 320,
      ty: theme.waypoints[2]?.y ?? 260,
      attackCooldown: 0,
      skillCooldown: 0,
      skillPulse: 0,
    },
    overclockTimer: 0,
    overclockCooldown: 0,
    buffs: {
      dmgMult: 1,
      spdMult: 1,
      rngMult: 1,
      enemySlowMult: 1,
      cardsPicked: [] as string[],
    },
    pendingCards: [] as RoguelikeCard[],
    aiHighlight: null as { x: number; y: number; label: string; timer: number } | null,
    activeDirective: "等待 AI 启动并下达建造指令",
    slots: theme.slots.map<BuildSlot>((s) => ({
      ...s,
      coverageScore: computeSlotCoverage(s.x, s.y, theme.waypoints),
    })),
  });

  const buildWaveQueue = useCallback(
    (waveNum: number): Array<"normal" | "fast" | "tank" | "boss"> => {
      const q: Array<"normal" | "fast" | "tank" | "boss"> = [];
      const density = gameId === "sentinel-grid" ? 1.55 : 1;
      const count = Math.round((6 + waveNum * 2.4) * density);
      for (let i = 0; i < count; i++) {
        if (waveNum >= 3 && i % 5 === 4) q.push("tank");
        else if (waveNum >= 2 && i % 3 === 2) q.push("fast");
        else q.push("normal");
      }
      if (waveNum % 3 === 0) {
        q.push("boss");
      }
      return q;
    },
    [gameId]
  );

  const resetGame = useCallback(() => {
    const t = getTDTheme(gameId);
    const s = stateRef.current;
    s.status = runningRef.current ? "running" : "idle";
    s.wave = 1;
    s.gold = t.startGold;
    s.hp = t.startHp;
    s.maxHp = t.startHp;
    s.score = 0;
    s.kills = 0;
    s.towers = [];
    s.enemies = [];
    s.projectiles = [];
    s.particles = [];
    s.texts = [];
    s.spawnQueue = buildWaveQueue(1);
    s.spawnTimer = 0.8;
    s.waveBreakTimer = 0;
    s.nextEnemyId = 1;
    s.nextTowerId = 1;
    s.hero = {
      x: t.waypoints[2]?.x ?? 320,
      y: t.waypoints[2]?.y ?? 260,
      tx: t.waypoints[2]?.x ?? 320,
      ty: t.waypoints[2]?.y ?? 260,
      attackCooldown: 0,
      skillCooldown: 0,
      skillPulse: 0,
    };
    s.overclockTimer = 0;
    s.overclockCooldown = 0;
    s.buffs = {
      dmgMult: 1,
      spdMult: 1,
      rngMult: 1,
      enemySlowMult: 1,
      cardsPicked: [],
    };
    s.pendingCards = [];
    s.aiHighlight = null;
    s.activeDirective = "对局已重置，等待 AI 下达首个战术指令";
    s.slots = t.slots.map((sl) => ({
      ...sl,
      coverageScore: computeSlotCoverage(sl.x, sl.y, t.waypoints),
    }));
  }, [gameId, buildWaveQueue]);

  useEffect(() => {
    resetGame();
  }, [resetGame]);

  useEffect(() => {
    const s = stateRef.current;
    if (isRunning && s.status === "idle") {
      s.status = "running";
    }
  }, [isRunning]);

  useImperativeHandle(
    ref,
    () => ({
      reset: resetGame,
      captureSnapshot: () => {
        const c = canvasRef.current;
        if (!c) return null;
        try {
          return c.toDataURL("image/jpeg", 0.65);
        } catch {
          return null;
        }
      },
      getSystemPrompt: () => {
        const t = getTDTheme(gameId);
        const towerList = t.towers
          .map(
            (tw) =>
              `- "${tw.key}" (${tw.name}): 费用=${tw.cost}, 伤害=${tw.damage}, 攻速=${tw.fireRate}/s, 射程=${tw.range}, 定位=${tw.role}`
          )
          .join("\n");

        const extraActions: string[] = [];
        if (t.hasHero) {
          extraActions.push(
            `- MOVE_HERO: {"action":"MOVE_HERO","slotId":"S3","reasoning":"..."} 将英雄移动到指定槽位附近拦截敌人`,
            `- HERO_SKILL: {"action":"HERO_SKILL","reasoning":"..."} 英雄冷却就绪时释放全范围冲击波`
          );
        }
        if (t.hasOverclock) {
          extraActions.push(
            `- OVERCLOCK: {"action":"OVERCLOCK","reasoning":"..."} 激活全体防御塔2倍攻速超频`
          );
        }
        if (t.hasRoguelikeCards) {
          extraActions.push(
            `- PICK_CARD: {"action":"PICK_CARD","cardIndex":0,"reasoning":"..."} 当出现 pendingCards 三选一肉鸽卡牌时，必须优先选卡 (0/1/2)`
          );
        }

        return `你是《${t.title}》的顶级职业 AI 指挥官。游戏完全由你自动操控，人类只观战。
可用炮塔类型：
${towerList}

你每次只能返回一个合法 JSON 对象，字段如下：
- BUILD_TOWER: {"action":"BUILD_TOWER","slotId":"S0","towerType":"${t.towers[0].key}","reasoning":"简短中文战术理由(<=28字)"}
- UPGRADE_TOWER: {"action":"UPGRADE_TOWER","towerId":"T1","reasoning":"..."} (升级费用为原价的85%*当前等级，最高3级)
- SELL_TOWER: {"action":"SELL_TOWER","towerId":"T1","reasoning":"..."} (返还70%花费)
${extraActions.join("\n")}
- WAIT: {"action":"WAIT","reasoning":"攒钱准备建造或升级"}

战术要点：
1. 若 pendingCards 非空，必须立即执行 PICK_CARD！
2. 优先在 coverageScore 高（路径覆盖分高）的空槽位建塔，尽早花光多余金币形成交叉火力（输出+减速+AOE搭配）。
3. 金币充足且高价值位置已有塔时，积极 UPGRADE_TOWER 提升 DPS。
4. reasoning 必须简明扼要，用中文说明本次决策逻辑。`;
      },
      getStatePrompt: () => {
        const s = stateRef.current;
        const t = getTDTheme(gameId);
        const occupiedMap = new Map(s.towers.map((tw) => [tw.slotId, tw]));
        const emptySlots = s.slots
          .filter((sl) => !occupiedMap.has(sl.id))
          .sort((a, b) => b.coverageScore - a.coverageScore)
          .map((sl) => ({ id: sl.id, coverageScore: sl.coverageScore }));

        const existingTowers = s.towers.map((tw) => {
          const bp = t.towers.find((b) => b.key === tw.typeKey) ?? t.towers[0];
          const upgradeCost =
            tw.level >= 3 ? null : Math.round(bp.cost * 0.85 * tw.level);
          return {
            towerId: tw.id,
            slotId: tw.slotId,
            type: tw.typeKey,
            name: bp.name,
            level: tw.level,
            upgradeCost,
          };
        });

        const topEnemies = [...s.enemies]
          .sort((a, b) => b.progress - a.progress)
          .slice(0, 6)
          .map((e) => ({
            name: e.name,
            kind: e.kind,
            hp: Math.round(e.hp),
            maxHp: Math.round(e.maxHp),
            progressPct: Math.round(e.progress * 100),
          }));

        const stateObj: Record<string, unknown> = {
          game: t.title,
          wave: `${s.wave}/${t.maxWaves}`,
          gold: Math.floor(s.gold),
          baseHp: `${s.hp}/${s.maxHp}`,
          kills: s.kills,
          enemiesAlive: s.enemies.length,
          remainingToSpawn: s.spawnQueue.length,
          leadingEnemies: topEnemies,
          emptySlotsTop: emptySlots.slice(0, 8),
          existingTowers,
          towerPrices: t.towers.map((tw) => ({
            key: tw.key,
            cost: tw.cost,
          })),
        };

        if (t.hasHero) {
          stateObj.hero = {
            skillReady: s.hero.skillCooldown <= 0,
            skillCooldownSec: Math.ceil(s.hero.skillCooldown),
          };
        }
        if (t.hasOverclock) {
          stateObj.overclock = {
            ready: s.overclockCooldown <= 0,
            activeSec: Math.ceil(s.overclockTimer),
          };
        }
        if (t.hasRoguelikeCards && s.pendingCards.length > 0) {
          stateObj.URGENT_pendingCards = s.pendingCards.map((c, idx) => ({
            cardIndex: idx,
            title: c.title,
            desc: c.desc,
          }));
        }

        return `当前战局 JSON：\n${JSON.stringify(stateObj)}`;
      },
      executeAIAction: (rawAction: Record<string, unknown>): ActionExecutionResult => {
        const s = stateRef.current;
        const t = getTDTheme(gameId);
        const actionType = String(rawAction.action || "WAIT").toUpperCase();
        const reason = String(rawAction.reasoning || "").slice(0, 60);

        if (s.status === "gameover" || s.status === "victory") {
          return { ok: false, summary: "对局已结束" };
        }
        if (s.status === "idle") {
          s.status = "running";
        }

        // Priority handle Roguelike card pick
        if (actionType === "PICK_CARD" && s.pendingCards.length > 0) {
          const idx = Math.max(
            0,
            Math.min(s.pendingCards.length - 1, Number(rawAction.cardIndex ?? 0))
          );
          const card = s.pendingCards[idx];
          if (card.effect === "dmg") s.buffs.dmgMult += card.value;
          if (card.effect === "speed") s.buffs.spdMult += card.value;
          if (card.effect === "range") s.buffs.rngMult += card.value;
          if (card.effect === "gold") s.gold += card.value;
          if (card.effect === "heal") {
            s.hp = Math.min(s.maxHp, s.hp + card.value);
            s.gold += 50;
          }
          if (card.effect === "slow_aura") {
            s.buffs.enemySlowMult = Math.max(0.55, s.buffs.enemySlowMult - card.value);
          }
          s.buffs.cardsPicked.push(card.title);
          s.pendingCards = [];
          s.wave += 1;
          s.spawnQueue = buildWaveQueue(s.wave);
          s.spawnTimer = 0.7;
          s.texts.push({
            x: CANVAS_W / 2,
            y: 120,
            text: `AI 选取卡牌：${card.title}`,
            color: "#facc15",
            life: 2.2,
          });
          s.activeDirective = `选卡【${card.title}】· ${reason}`;
          return { ok: true, summary: `已选择肉鸽卡牌【${card.title}】(${card.desc})` };
        }

        if (actionType === "BUILD_TOWER") {
          const slotId = String(rawAction.slotId || "").toUpperCase();
          const towerKey = String(rawAction.towerType || t.towers[0].key).toLowerCase();
          const bp =
            t.towers.find((b) => b.key === towerKey) ?? t.towers[0];

          let slot = s.slots.find((sl) => sl.id === slotId);
          const occupied = new Set(s.towers.map((tw) => tw.slotId));
          if (!slot || occupied.has(slot.id)) {
            // Fallback to highest coverage empty slot so AI intent still succeeds cleanly
            slot = [...s.slots]
              .filter((sl) => !occupied.has(sl.id))
              .sort((a, b) => b.coverageScore - a.coverageScore)[0];
          }
          if (!slot) {
            return { ok: false, summary: "所有建塔点位已满，无法继续建造" };
          }
          if (s.gold < bp.cost) {
            return {
              ok: false,
              summary: `金币不足：建造 ${bp.name} 需要 ${bp.cost}，当前仅 ${Math.floor(s.gold)}`,
            };
          }

          s.gold -= bp.cost;
          const newId = `T${s.nextTowerId++}`;
          s.towers.push({
            id: newId,
            slotId: slot.id,
            x: slot.x,
            y: slot.y,
            typeKey: bp.key,
            level: 1,
            cooldown: 0,
            angle: 0,
            totalSpent: bp.cost,
            flashTimer: 0.6,
          });
          s.aiHighlight = {
            x: slot.x,
            y: slot.y,
            label: `AI 建造 ${bp.name}`,
            timer: 2.4,
          };
          s.texts.push({
            x: slot.x,
            y: slot.y - 24,
            text: `+${bp.name}`,
            color: bp.color,
            life: 1.4,
          });
          s.activeDirective = `在 ${slot.id} 建造 ${bp.name} · ${reason}`;
          return {
            ok: true,
            summary: `在 ${slot.id} 建造了 ${bp.name} (${newId})，花费 ${bp.cost} 金币`,
          };
        }

        if (actionType === "UPGRADE_TOWER") {
          const towerId = String(rawAction.towerId || "").toUpperCase();
          let tw = s.towers.find((item) => item.id === towerId);
          if (!tw) {
            tw = s.towers.find((item) => item.level < 3);
          }
          if (!tw) {
            return { ok: false, summary: "没有可升级的防御塔" };
          }
          if (tw.level >= 3) {
            return { ok: false, summary: `${tw.id} 已达最高等级 Lv.3` };
          }
          const bp = t.towers.find((b) => b.key === tw!.typeKey) ?? t.towers[0];
          const cost = Math.round(bp.cost * 0.85 * tw.level);
          if (s.gold < cost) {
            return {
              ok: false,
              summary: `升级 ${bp.name} (${tw.id}) 需要 ${cost} 金币，当前 ${Math.floor(s.gold)}`,
            };
          }
          s.gold -= cost;
          tw.level += 1;
          tw.totalSpent += cost;
          tw.flashTimer = 0.7;
          s.aiHighlight = {
            x: tw.x,
            y: tw.y,
            label: `AI 升级 ${bp.name} Lv.${tw.level}`,
            timer: 2.4,
          };
          s.texts.push({
            x: tw.x,
            y: tw.y - 26,
            text: `Lv.${tw.level} 升级!`,
            color: "#facc15",
            life: 1.5,
          });
          s.activeDirective = `升级 ${tw.id}(${bp.name}) 至 Lv.${tw.level} · ${reason}`;
          return {
            ok: true,
            summary: `已将 ${tw.id} (${bp.name}) 升级至 Lv.${tw.level}，花费 ${cost} 金币`,
          };
        }

        if (actionType === "SELL_TOWER") {
          const towerId = String(rawAction.towerId || "").toUpperCase();
          const idx = s.towers.findIndex((item) => item.id === towerId);
          if (idx === -1) {
            return { ok: false, summary: `未找到防御塔 ${towerId}` };
          }
          const tw = s.towers[idx];
          const refund = Math.round(tw.totalSpent * 0.7);
          s.gold += refund;
          s.towers.splice(idx, 1);
          s.texts.push({
            x: tw.x,
            y: tw.y - 20,
            text: `+${refund}G`,
            color: "#fbbf24",
            life: 1.3,
          });
          s.activeDirective = `出售 ${tw.id} 回收 ${refund} 金币`;
          return { ok: true, summary: `已出售 ${tw.id}，回收 ${refund} 金币` };
        }

        if (actionType === "MOVE_HERO" && t.hasHero) {
          const slotId = String(rawAction.slotId || "").toUpperCase();
          const slot = s.slots.find((sl) => sl.id === slotId) ?? s.slots[2];
          s.hero.tx = slot.x;
          s.hero.ty = slot.y;
          s.aiHighlight = {
            x: slot.x,
            y: slot.y,
            label: "AI 调遣英雄驻防",
            timer: 2.2,
          };
          s.activeDirective = `调遣英雄前往 ${slot.id} 附近拦截 · ${reason}`;
          return { ok: true, summary: `英雄正在赶往 ${slot.id} 附近协防` };
        }

        if (actionType === "HERO_SKILL" && t.hasHero) {
          if (s.hero.skillCooldown > 0) {
            return {
              ok: false,
              summary: `英雄技能冷却中（剩余 ${Math.ceil(s.hero.skillCooldown)}s）`,
            };
          }
          s.hero.skillCooldown = 12;
          s.hero.skillPulse = 1;
          let hitCount = 0;
          for (const e of s.enemies) {
            e.hp -= 55 + s.wave * 10;
            e.slowTimer = Math.max(e.slowTimer, 3.0);
            hitCount++;
          }
          s.texts.push({
            x: s.hero.x,
            y: s.hero.y - 30,
            text: gameId === "moyu-defense" ? "带薪摸鱼光环!" : "英雄震荡冲击波!",
            color: "#38bdf8",
            life: 1.8,
          });
          s.activeDirective = `释放英雄大招命中 ${hitCount} 敌！`;
          return { ok: true, summary: `英雄大招释放成功，重创并减速 ${hitCount} 个敌人` };
        }

        if (actionType === "OVERCLOCK" && t.hasOverclock) {
          if (s.overclockCooldown > 0) {
            return {
              ok: false,
              summary: `超频冷却中（剩余 ${Math.ceil(s.overclockCooldown)}s）`,
            };
          }
          s.overclockTimer = 6;
          s.overclockCooldown = 14;
          s.texts.push({
            x: CANVAS_W / 2,
            y: 90,
            text: "AI 激活全阵超频 (2x 攻速)!",
            color: "#22d3ee",
            life: 1.8,
          });
          s.activeDirective = "全阵超频 2x 攻速已激活";
          return { ok: true, summary: "已激活 6 秒全体炮塔 2x 攻速超频" };
        }

        s.activeDirective = reason ? `攒钱观望 · ${reason}` : "攒钱观望下一波机会";
        return { ok: true, summary: reason || "AI 选择暂缓操作，积攒金币" };
      },
    }),
    [gameId, resetGame, buildWaveQueue]
  );

  // Main 60FPS Simulation & Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let telemetryAcc = 0;

    const spawnEnemy = (kind: "normal" | "fast" | "tank" | "boss") => {
      const s = stateRef.current;
      const t = getTDTheme(gameId);
      const start = t.waypoints[0];
      const waveScale = 1 + (s.wave - 1) * 0.34;
      const baseHp =
        kind === "boss"
          ? 340
          : kind === "tank"
          ? 140
          : kind === "fast"
          ? 52
          : 78;
      const speed =
        (kind === "fast"
          ? 104
          : kind === "tank"
          ? 52
          : kind === "boss"
          ? 44
          : 74) * s.buffs.enemySlowMult;
      const reward =
        kind === "boss" ? 95 : kind === "tank" ? 28 : kind === "fast" ? 16 : 14;
      const radius =
        kind === "boss" ? 20 : kind === "tank" ? 14 : kind === "fast" ? 9 : 11;
      const color =
        kind === "boss"
          ? "#f43f5e"
          : kind === "tank"
          ? "#f59e0b"
          : kind === "fast"
          ? "#38bdf8"
          : "#e879f9";

      s.enemies.push({
        id: s.nextEnemyId++,
        name: t.enemyNames[kind],
        kind,
        x: start.x,
        y: start.y,
        hp: Math.round(baseHp * waveScale),
        maxHp: Math.round(baseHp * waveScale),
        speed,
        reward,
        pathIndex: 1,
        progress: 0,
        slowTimer: 0,
        radius,
        color,
      });
    };

    const spawnBurst = (x: number, y: number, color: string, count = 8) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 85;
        s.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.45,
          maxLife: 0.45,
          color,
          size: 2 + Math.random() * 2.5,
        });
      }
    };

    const update = (dt: number) => {
      const s = stateRef.current;
      const t = getTDTheme(gameId);

      if (!runningRef.current || s.status !== "running") return;

      // Pause combat while waiting for AI to pick a Roguelike card
      if (s.pendingCards.length > 0) return;

      // Cooldowns
      if (s.overclockTimer > 0) s.overclockTimer = Math.max(0, s.overclockTimer - dt);
      if (s.overclockCooldown > 0)
        s.overclockCooldown = Math.max(0, s.overclockCooldown - dt);
      if (s.hero.skillCooldown > 0)
        s.hero.skillCooldown = Math.max(0, s.hero.skillCooldown - dt);
      if (s.hero.skillPulse > 0)
        s.hero.skillPulse = Math.max(0, s.hero.skillPulse - dt * 1.4);
      if (s.aiHighlight) {
        s.aiHighlight.timer -= dt;
        if (s.aiHighlight.timer <= 0) s.aiHighlight = null;
      }

      // Wave spawning
      if (s.spawnQueue.length > 0) {
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const next = s.spawnQueue.shift()!;
          spawnEnemy(next);
          s.spawnTimer = gameId === "sentinel-grid" ? 0.42 : 0.72;
        }
      } else if (s.enemies.length === 0) {
        if (s.wave >= t.maxWaves) {
          s.status = "victory";
          s.activeDirective = "AI 成功防守全部波次，获得胜利！";
          return;
        }
        if (t.hasRoguelikeCards) {
          s.pendingCards = drawRandomCards();
          s.activeDirective = "波次清空！等待 AI 从 3 张肉鸽卡牌中决策选择";
          return;
        }
        s.waveBreakTimer += dt;
        if (s.waveBreakTimer >= 1.8) {
          s.waveBreakTimer = 0;
          s.wave += 1;
          s.gold += 35 + s.wave * 6;
          s.spawnQueue = buildWaveQueue(s.wave);
          s.spawnTimer = 0.6;
        }
      }

      // Move Hero
      if (t.hasHero) {
        const dx = s.hero.tx - s.hero.x;
        const dy = s.hero.ty - s.hero.y;
        const d = Math.hypot(dx, dy);
        if (d > 4) {
          const step = Math.min(d, 130 * dt);
          s.hero.x += (dx / d) * step;
          s.hero.y += (dy / d) * step;
        }
        s.hero.attackCooldown = Math.max(0, s.hero.attackCooldown - dt);
        if (s.hero.attackCooldown <= 0) {
          const target = s.enemies
            .filter((e) => Math.hypot(e.x - s.hero.x, e.y - s.hero.y) <= 135)
            .sort((a, b) => b.progress - a.progress)[0];
          if (target) {
            s.hero.attackCooldown = 0.55;
            s.projectiles.push({
              x: s.hero.x,
              y: s.hero.y,
              tx: target.x,
              ty: target.y,
              targetId: target.id,
              speed: 380,
              damage: (26 + s.wave * 3) * s.buffs.dmgMult,
              color: "#facc15",
              splash: 28,
              slow: 0,
              chain: 0,
            });
          }
        }
      }

      // Move Enemies
      const totalSegments = t.waypoints.length - 1;
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
        const effSpeed = e.slowTimer > 0 ? e.speed * 0.52 : e.speed;
        const wp = t.waypoints[e.pathIndex];
        if (!wp) {
          s.hp = Math.max(0, s.hp - (e.kind === "boss" ? 5 : 1));
          s.enemies.splice(i, 1);
          if (s.hp <= 0) {
            s.status = "gameover";
            s.activeDirective = "基地失守，可重置让 AI 再次挑战";
          }
          continue;
        }
        const dx = wp.x - e.x;
        const dy = wp.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= effSpeed * dt + 2) {
          e.x = wp.x;
          e.y = wp.y;
          e.pathIndex += 1;
        } else {
          e.x += (dx / dist) * effSpeed * dt;
          e.y += (dy / dist) * effSpeed * dt;
        }
        e.progress = Math.min(1, (e.pathIndex - 1 + (1 - Math.min(1, dist / 260))) / totalSegments);
      }

      // Towers fire
      const speedBoost = s.overclockTimer > 0 ? 2 : 1;
      for (const tw of s.towers) {
        if (tw.flashTimer > 0) tw.flashTimer = Math.max(0, tw.flashTimer - dt);
        const bp = t.towers.find((b) => b.key === tw.typeKey) ?? t.towers[0];
        const effRange = bp.range * (1 + (tw.level - 1) * 0.14) * s.buffs.rngMult;
        const effRate = bp.fireRate * (1 + (tw.level - 1) * 0.22) * s.buffs.spdMult * speedBoost;
        const effDamage = bp.damage * (1 + (tw.level - 1) * 0.58) * s.buffs.dmgMult;

        tw.cooldown = Math.max(0, tw.cooldown - dt);
        if (tw.cooldown <= 0) {
          const target = s.enemies
            .filter((e) => Math.hypot(e.x - tw.x, e.y - tw.y) <= effRange)
            .sort((a, b) => b.progress - a.progress)[0];
          if (target) {
            tw.angle = Math.atan2(target.y - tw.y, target.x - tw.x);
            tw.cooldown = 1 / effRate;
            s.projectiles.push({
              x: tw.x,
              y: tw.y,
              tx: target.x,
              ty: target.y,
              targetId: target.id,
              speed: 440,
              damage: effDamage,
              color: bp.color,
              splash: bp.splash ?? 0,
              slow: bp.slow ?? 0,
              chain: bp.chain ?? 0,
            });
          }
        }
      }

      // Projectiles
      for (let i = s.projectiles.length - 1; i >= 0; i--) {
        const p = s.projectiles[i];
        const target = s.enemies.find((e) => e.id === p.targetId);
        if (target) {
          p.tx = target.x;
          p.ty = target.y;
        }
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= p.speed * dt + 8) {
          // Impact
          if (p.splash > 0) {
            spawnBurst(p.tx, p.ty, p.color, 12);
            for (const e of s.enemies) {
              if (Math.hypot(e.x - p.tx, e.y - p.ty) <= p.splash) {
                e.hp -= p.damage;
                if (p.slow > 0) e.slowTimer = Math.max(e.slowTimer, 2.2);
              }
            }
          } else if (target) {
            target.hp -= p.damage;
            if (p.slow > 0) target.slowTimer = Math.max(target.slowTimer, 2.4);
            spawnBurst(target.x, target.y, p.color, 5);
            if (p.chain > 1) {
              const others = s.enemies
                .filter((e) => e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 115)
                .slice(0, p.chain - 1);
              for (const o of others) {
                o.hp -= p.damage * 0.65;
                spawnBurst(o.x, o.y, p.color, 4);
              }
            }
          }
          s.projectiles.splice(i, 1);
        } else {
          p.x += (dx / dist) * p.speed * dt;
          p.y += (dy / dist) * p.speed * dt;
        }
      }

      // Dead enemies cleanup
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        if (e.hp <= 0) {
          s.gold += e.reward;
          s.score += e.reward * 10;
          s.kills += 1;
          spawnBurst(e.x, e.y, e.color, e.kind === "boss" ? 26 : 10);
          s.texts.push({
            x: e.x,
            y: e.y - 12,
            text: `+${e.reward}G`,
            color: "#fde047",
            life: 0.9,
          });
          s.enemies.splice(i, 1);
        }
      }

      // Particles & floating text
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.texts.length - 1; i >= 0; i--) {
        const tx = s.texts[i];
        tx.y -= 24 * dt;
        tx.life -= dt;
        if (tx.life <= 0) s.texts.splice(i, 1);
      }
    };

    const render = () => {
      const s = stateRef.current;
      const t = getTDTheme(gameId);

      // Biome color override for Princeton TD
      const activeBiome = t.biomes
        ? t.biomes[Math.floor((s.wave - 1) / 2) % t.biomes.length]
        : null;

      // Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
      bgGrad.addColorStop(0, activeBiome ? activeBiome.bg : t.bgColors[0]);
      bgGrad.addColorStop(1, t.bgColors[1]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Grid lines
      ctx.strokeStyle = t.gridColor;
      ctx.lineWidth = 1;
      for (let x = 0; x <= CANVAS_W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_H);
        ctx.stroke();
      }
      for (let y = 0; y <= CANVAS_H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_W, y);
        ctx.stroke();
      }

      // Office cubicle decoration for Moyu Defense
      if (t.isometric) {
        ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
        for (const sl of s.slots) {
          ctx.fillRect(sl.x - 28, sl.y - 20, 56, 40);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
          ctx.strokeRect(sl.x - 28, sl.y - 20, 56, 40);
        }
      }

      // Path road
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      t.waypoints.forEach((wp, idx) => {
        if (idx === 0) ctx.moveTo(wp.x, wp.y);
        else ctx.lineTo(wp.x, wp.y);
      });
      ctx.strokeStyle = t.pathBorder;
      ctx.lineWidth = 46;
      ctx.stroke();

      ctx.strokeStyle = activeBiome ? activeBiome.path : t.pathColor;
      ctx.lineWidth = 38;
      ctx.stroke();

      // Path center dashed guide
      ctx.setLineDash([10, 12]);
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);

      // Start & Base Core markers
      const wpStart = t.waypoints[0];
      const wpEnd = t.waypoints[t.waypoints.length - 1];
      ctx.fillStyle = "rgba(244, 63, 94, 0.85)";
      ctx.beginPath();
      ctx.arc(wpStart.x + 16, wpStart.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("IN", wpStart.x + 16, wpStart.y + 3);

      // Base Core
      ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
      ctx.beginPath();
      ctx.arc(wpEnd.x - 20, wpEnd.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(wpEnd.x - 20, wpEnd.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#070b14";
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.fillText(gameId === "moyu-defense" ? "工位" : "核心", wpEnd.x - 20, wpEnd.y + 4);

      // Build Slots
      const occupiedIds = new Set(s.towers.map((tw) => tw.slotId));
      for (const sl of s.slots) {
        if (occupiedIds.has(sl.id)) continue;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sl.x, sl.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
        ctx.fill();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "bold 10px JetBrains Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText(sl.id, sl.x, sl.y + 3);
        ctx.restore();
      }

      // Placed Towers
      for (const tw of s.towers) {
        const bp = t.towers.find((b) => b.key === tw.typeKey) ?? t.towers[0];
        const effRange = bp.range * (1 + (tw.level - 1) * 0.14) * s.buffs.rngMult;

        // Subtle range ring
        ctx.beginPath();
        ctx.arc(tw.x, tw.y, effRange, 0, Math.PI * 2);
        ctx.fillStyle = `${bp.color}0d`;
        ctx.fill();
        ctx.strokeStyle = `${bp.color}26`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Tower base (with 3D drop shadow for Moyu Defense)
        if (t.isometric) {
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.beginPath();
          ctx.ellipse(tw.x, tw.y + 12, 22, 11, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(tw.x, tw.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = tw.flashTimer > 0 ? "#ffffff" : bp.color;
        ctx.lineWidth = tw.flashTimer > 0 ? 3.5 : 2.5;
        ctx.stroke();

        // Rotating turret barrel
        ctx.save();
        ctx.translate(tw.x, tw.y);
        ctx.rotate(tw.angle);
        ctx.fillStyle = bp.color;
        ctx.fillRect(0, -4, 18, 8);
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Level stars + ID label
        ctx.fillStyle = "#facc15";
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("★".repeat(tw.level), tw.x, tw.y - 24);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "10px JetBrains Mono, monospace";
        ctx.fillText(`${tw.id} ${bp.name.slice(0, 2)}`, tw.x, tw.y + 32);
      }

      // Hero unit
      if (t.hasHero) {
        if (s.hero.skillPulse > 0) {
          ctx.beginPath();
          ctx.arc(s.hero.x, s.hero.y, (1 - s.hero.skillPulse) * 260 + 25, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(56, 189, 248, ${s.hero.skillPulse})`;
          ctx.lineWidth = 4;
          ctx.stroke();
        }
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(s.hero.x, s.hero.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(gameId === "moyu-defense" ? "摸鱼王" : "HERO", s.hero.x, s.hero.y + 3);
      }

      // Enemies
      for (const e of s.enemies) {
        ctx.fillStyle = e.slowTimer > 0 ? "#38bdf8" : e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = e.kind === "boss" ? 3 : 1.2;
        ctx.stroke();

        // Health bar
        const bw = e.radius * 2.4;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 5);
        ctx.fillStyle = ratio > 0.45 ? "#22c55e" : "#f43f5e";
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * ratio, 5);

        if (e.kind === "boss" || gameId === "moyu-defense") {
          ctx.fillStyle = "#f8fafc";
          ctx.font = "bold 10px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(e.name, e.x, e.y - e.radius - 14);
        }
      }

      // Projectiles
      for (const p of s.projectiles) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.splash > 0 ? 5.5 : 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Particles
      for (const pt of s.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating texts
      for (const tx of s.texts) {
        ctx.globalAlpha = Math.min(1, tx.life);
        ctx.fillStyle = tx.color;
        ctx.font = "bold 12px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(tx.text, tx.x, tx.y);
      }
      ctx.globalAlpha = 1;

      // AI Highlight Target Ring
      if (s.aiHighlight) {
        const pulse = 26 + Math.sin(performance.now() / 120) * 6;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.aiHighlight.x, s.aiHighlight.y, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fillRect(s.aiHighlight.x - 62, s.aiHighlight.y - 54, 124, 20);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1;
        ctx.strokeRect(s.aiHighlight.x - 62, s.aiHighlight.y - 54, 124, 20);
        ctx.fillStyle = "#7dd3fc";
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(s.aiHighlight.label, s.aiHighlight.x, s.aiHighlight.y - 40);
      }

      // Top Canvas Info Pill
      ctx.fillStyle = "rgba(7, 11, 20, 0.78)";
      ctx.fillRect(14, 12, activeBiome ? 310 : 225, 30);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(14, 12, activeBiome ? 310 : 225, 30);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(
        activeBiome
          ? `${t.title} · 生态: ${activeBiome.name}`
          : t.title,
        24,
        31
      );

      // Overclock banner
      if (s.overclockTimer > 0) {
        ctx.fillStyle = "rgba(6, 182, 212, 0.25)";
        ctx.fillRect(CANVAS_W - 210, 12, 196, 30);
        ctx.strokeStyle = "#22d3ee";
        ctx.strokeRect(CANVAS_W - 210, 12, 196, 30);
        ctx.fillStyle = "#67e8f9";
        ctx.font = "bold 12px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`⚡ 超频 2x (${s.overclockTimer.toFixed(1)}s)`, CANVAS_W - 112, 31);
      }

      // Roguelike 3-Card Overlay (Barrens Outpost)
      if (s.pendingCards.length > 0) {
        ctx.fillStyle = "rgba(7, 11, 20, 0.82)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = "#facc15";
        ctx.font = "bold 20px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("荒原肉鸽强化 · 等待 AI 自主三选一", CANVAS_W / 2, 128);

        s.pendingCards.forEach((card, idx) => {
          const cw = 210;
          const ch = 165;
          const cx = CANVAS_W / 2 - 335 + idx * 230;
          const cy = 165;
          ctx.fillStyle = "#11192e";
          ctx.fillRect(cx, cy, cw, ch);
          ctx.strokeStyle = "#eab308";
          ctx.lineWidth = 2;
          ctx.strokeRect(cx, cy, cw, ch);

          ctx.fillStyle = "#fde047";
          ctx.font = "bold 12px JetBrains Mono, monospace";
          ctx.fillText(`CARD #${idx}`, cx + cw / 2, cy + 32);

          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 17px Inter, sans-serif";
          ctx.fillText(card.title, cx + cw / 2, cy + 72);

          ctx.fillStyle = "#cbd5e1";
          ctx.font = "12px Inter, sans-serif";
          ctx.fillText(card.desc, cx + cw / 2, cy + 114);
        });
      }

      // Gameover / Victory Overlay
      if (s.status === "gameover" || s.status === "victory") {
        ctx.fillStyle = "rgba(7, 11, 20, 0.8)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = s.status === "victory" ? "#34d399" : "#fb7185";
        ctx.font = "bold 34px Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          s.status === "victory" ? "AI 通关胜利！" : "防线失守 · GAME OVER",
          CANVAS_W / 2,
          CANVAS_H / 2 - 14
        );
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "15px Inter, sans-serif";
        ctx.fillText(
          `波次 ${s.wave}/${t.maxWaves} · 击杀 ${s.kills} · 得分 ${s.score}`,
          CANVAS_W / 2,
          CANVAS_H / 2 + 24
        );
      }
    };

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dt = rawDt * speedRef.current;
      update(dt);
      render();

      telemetryAcc += rawDt;
      if (telemetryAcc >= 0.25) {
        telemetryAcc = 0;
        const s = stateRef.current;
        const t = getTDTheme(gameId);
        onTelemetry({
          status: s.status,
          wave: s.wave,
          maxWaves: t.maxWaves,
          score: s.score,
          hp: s.hp,
          maxHp: s.maxHp,
          resourceLabel: "金币",
          resourceValue: Math.floor(s.gold),
          kills: s.kills,
          secondaryLabel: "防御塔",
          secondaryValue: `${s.towers.length}/${s.slots.length}`,
          activeDirective: s.activeDirective,
          urgentPrompt: s.pendingCards.length > 0,
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [gameId, onTelemetry, buildWaveQueue]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#070b14] shadow-2xl">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="block w-full h-auto select-none pointer-events-none"
      />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-sky-400/30 bg-slate-950/80 px-2.5 py-1 text-[11px] font-medium text-sky-300 backdrop-blur">
        仅 AI 自动操控 · 观战视角
      </div>
    </div>
  );
});
