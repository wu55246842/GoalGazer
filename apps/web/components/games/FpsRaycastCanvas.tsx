"use client";
import { useTranslation } from "../Language";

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

const CANVAS_W = 860;
const CANVAS_H = 520;
const FOV = Math.PI / 3;

interface WeaponSpec {
  name: string;
  damage: number;
  fireRate: number;
  magSize: number;
  range: number;
  spread: number;
  color: string;
  role: string;
}

interface FpsEnemy {
  id: number;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackCooldown: number;
  hitFlash: number;
  isBoss: boolean;
}

interface FpsPickup {
  id: number;
  kind: "medkit" | "ammo";
  x: number;
  y: number;
}

interface FpsTheme {
  title: string;
  maxWaves: number;
  ceilingTop: string;
  ceilingBot: string;
  floorTop: string;
  floorBot: string;
  wallRgb: [number, number, number];
  wallAccentRgb: [number, number, number];
  enemyBody: string;
  enemyAccent: string;
  enemyName: string;
  bossName: string;
  weapons: WeaponSpec[];
  map: number[][];
}

function getFpsTheme(gameId: string): FpsTheme {
  if (gameId === "enari-arena") {
    return {
      title: "Enari · CS 风格 3D 竞技场",
      maxWaves: 12,
      ceilingTop: "#1e3a5f",
      ceilingBot: "#60a5fa",
      floorTop: "#785a3a",
      floorBot: "#b08959",
      wallRgb: [194, 155, 107],
      wallAccentRgb: [148, 108, 66],
      enemyBody: "#dc2626",
      enemyAccent: "#fde047",
      enemyName: "战术匪徒",
      bossName: "重装队长",
      weapons: [
        { name: "AK-47 步枪", damage: 34, fireRate: 5.5, magSize: 30, range: 9, spread: 0.06, color: "#f59e0b", role: "中远距主力步枪" },
        { name: "AWP 狙击枪", damage: 115, fireRate: 1.0, magSize: 8, range: 14, spread: 0.01, color: "#10b981", role: "一枪高爆头秒杀" },
        { name: "沙漠之鹰", damage: 55, fireRate: 2.6, magSize: 10, range: 7.5, spread: 0.04, color: "#cbd5e1", role: "近中距高伤手枪" },
      ],
      map: [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 1],
        [1, 0, 0, 0, 0, 2, 2, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 1],
        [1, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 1],
        [1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      ],
    };
  }

  if (gameId === "doom-dungeon") {
    return {
      title: "Doom Dungeon · 复古地牢 3D FPS",
      maxWaves: 15,
      ceilingTop: "#18080c",
      ceilingBot: "#3b0f17",
      floorTop: "#1f1518",
      floorBot: "#382428",
      wallRgb: [130, 56, 56],
      wallAccentRgb: [195, 76, 46],
      enemyBody: "#ef4444",
      enemyAccent: "#facc15",
      enemyName: "地牢恶魔",
      bossName: "地狱领主",
      weapons: [
        { name: "超级霰弹枪", damage: 72, fireRate: 1.4, magSize: 12, range: 5.8, spread: 0.14, color: "#f97316", role: "近距贴脸轰杀" },
        { name: "等离子步枪", damage: 28, fireRate: 7.0, magSize: 40, range: 10, spread: 0.05, color: "#38bdf8", role: "中远距持续压制" },
        { name: "地牢火箭筒", damage: 135, fireRate: 0.9, magSize: 6, range: 12, spread: 0.03, color: "#ef4444", role: "重火力秒杀领主" },
      ],
      map: [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 2, 0, 0, 0, 0, 2, 0, 2, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 1],
        [1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1],
        [1, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      ],
    };
  }

  // Default: cordon-fps
  return {
    title: "Cordon · 警戒线 3D FPS",
    maxWaves: 12,
    ceilingTop: "#091322",
    ceilingBot: "#142640",
    floorTop: "#111b2e",
    floorBot: "#1e2e4a",
    wallRgb: [72, 128, 178],
    wallAccentRgb: [56, 189, 248],
    enemyBody: "#f43f5e",
    enemyAccent: "#22d3ee",
    enemyName: "警戒机兵",
    bossName: "重装处决者",
    weapons: [
      { name: "突击脉冲步枪", damage: 30, fireRate: 6.0, magSize: 32, range: 10, spread: 0.05, color: "#38bdf8", role: "全能中距火力" },
      { name: "战术霰弹枪", damage: 78, fireRate: 1.5, magSize: 10, range: 5.5, spread: 0.14, color: "#f97316", role: "近战爆发清场" },
      { name: "电磁狙击枪", damage: 120, fireRate: 1.1, magSize: 8, range: 14, spread: 0.01, color: "#a855f7", role: "超远精准狙击" },
    ],
    map: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 2, 2, 0, 0, 0, 0, 2, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 2, 0, 0, 0, 0, 0, 2, 2, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
  };
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function isWall(map: number[][], x: number, y: number): boolean {
  const mx = Math.floor(x);
  const my = Math.floor(y);
  if (my < 0 || my >= map.length || mx < 0 || mx >= map[0].length) return true;
  return map[my][mx] !== 0;
}

function hasLineOfSight(
  map: number[][],
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.ceil(dist * 6);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isWall(map, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
  }
  return true;
}

interface FpsRaycastCanvasProps {
  gameId: string;
  isRunning: boolean;
  speedMultiplier: number;
  onTelemetry: (t: GameTelemetry) => void;
}

export const FpsRaycastCanvas = forwardRef<
  GameEngineHandle,
  FpsRaycastCanvasProps
>(function FpsRaycastCanvas(
  { gameId, isRunning, speedMultiplier, onTelemetry },
  ref
) {
  const ui=useTranslation();
  const translate=useRef(ui);
  translate.current=ui;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runningRef = useRef(isRunning);
  const speedRef = useRef(speedMultiplier);
  runningRef.current = isRunning;
  speedRef.current = speedMultiplier;

  const stateRef = useRef({
    status: "idle" as "idle" | "running" | "gameover" | "victory",
    wave: 1,
    score: 0,
    kills: 0,
    headshots: 0,
    player: {
      x: 5.5,
      y: 5.5,
      angle: 0,
      hp: 100,
      maxHp: 100,
      weaponIndex: 0,
      ammo: [32, 10, 8],
      reloadTimer: 0,
      fireCooldown: 0,
      recoil: 0,
      muzzleFlash: 0,
      damageFlash: 0,
      hitmarker: 0,
      headshotBanner: 0,
      bobPhase: 0,
    },
    enemies: [] as FpsEnemy[],
    pickups: [] as FpsPickup[],
    nextId: 1,
    aiOrder: {
      mode: "HOLD" as
        | "HOLD"
        | "ENGAGE_TARGET"
        | "STRAFE_AND_FIRE"
        | "RETREAT_AND_RELOAD"
        | "SEEK_PICKUP",
      targetId: null as number | null,
      pickupId: null as number | null,
      strafeDir: 1, // -1 left, 1 right
      reason: "等待 AI 启动下达 3D 战术指令",
    },
  });

  const spawnWave = useCallback(
    (waveNum: number) => {
      const s = stateRef.current;
      const t = getFpsTheme(gameId);
      const count = 3 + Math.min(7, waveNum);
      const spawnCandidates = [
        { x: 1.5, y: 1.5 },
        { x: 10.5, y: 1.5 },
        { x: 1.5, y: 10.5 },
        { x: 10.5, y: 10.5 },
        { x: 5.5, y: 1.5 },
        { x: 5.5, y: 10.5 },
        { x: 1.5, y: 5.5 },
        { x: 10.5, y: 5.5 },
      ];
      for (let i = 0; i < count; i++) {
        const pt = spawnCandidates[i % spawnCandidates.length];
        const jitterX = (Math.random() - 0.5) * 0.4;
        const jitterY = (Math.random() - 0.5) * 0.4;
        const isBoss = waveNum % 3 === 0 && i === count - 1;
        const maxHp = Math.round((isBoss ? 220 : 85) * (1 + (waveNum - 1) * 0.16));
        s.enemies.push({
          id: s.nextId++,
          name: isBoss ? t.bossName : t.enemyName,
          x: pt.x + jitterX,
          y: pt.y + jitterY,
          hp: maxHp,
          maxHp,
          speed: isBoss ? 1.05 : 1.35 + Math.random() * 0.35,
          attackCooldown: 1.2 + Math.random() * 0.8,
          hitFlash: 0,
          isBoss,
        });
      }

      // Spawn a medkit & ammo pickup each wave
      if (s.pickups.length < 3) {
        s.pickups.push({
          id: s.nextId++,
          kind: "medkit",
          x: 3.5,
          y: 5.5,
        });
        s.pickups.push({
          id: s.nextId++,
          kind: "ammo",
          x: 8.5,
          y: 5.5,
        });
      }
    },
    [gameId]
  );

  const resetGame = useCallback(() => {
    const t = getFpsTheme(gameId);
    const s = stateRef.current;
    s.status = runningRef.current ? "running" : "idle";
    s.wave = 1;
    s.score = 0;
    s.kills = 0;
    s.headshots = 0;
    s.player = {
      x: 5.5,
      y: 5.5,
      angle: 0,
      hp: 100,
      maxHp: 100,
      weaponIndex: 0,
      ammo: t.weapons.map((w) => w.magSize),
      reloadTimer: 0,
      fireCooldown: 0,
      recoil: 0,
      muzzleFlash: 0,
      damageFlash: 0,
      hitmarker: 0,
      headshotBanner: 0,
      bobPhase: 0,
    };
    s.enemies = [];
    s.pickups = [];
    s.nextId = 1;
    s.aiOrder = {
      mode: "HOLD",
      targetId: null,
      pickupId: null,
      strafeDir: 1,
      reason: "等待 AI 下达首个战术指令",
    };
    spawnWave(1);
  }, [gameId, spawnWave]);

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
        const t = getFpsTheme(gameId);
        const wText = t.weapons
          .map(
            (w, idx) =>
              `- weaponIndex=${idx} (${w.name}): 伤害=${w.damage}, 射速=${w.fireRate}/s, 射程=${w.range}, 弹匣=${w.magSize}, 定位=${w.role}`
          )
          .join("\n");

        return `你是《${t.title}》的职业 3D FPS AI 特勤干员。玩家视角完全由你全自动控制，人类只观战。
可用武器：
${wText}

你每次只能返回一个合法 JSON 对象，支持以下指令：
1. {"action":"ENGAGE_TARGET","targetId":1,"weaponIndex":0,"strafeDir":"left","reasoning":"简短中文战术理由(<=28字)"} — 索敌接近、瞄准并开火击杀指定敌人
2. {"action":"STRAFE_AND_FIRE","targetId":1,"weaponIndex":0,"strafeDir":"right","reasoning":"..."} — 保持距离横移走位躲避攻击并持续射击
3. {"action":"RETREAT_AND_RELOAD","reasoning":"..."} — 后撤并立即换弹
4. {"action":"SEEK_PICKUP","pickupId":9,"reasoning":"..."} — 前往拾取血包(medkit)或弹药箱(ammo)
5. {"action":"SWITCH_WEAPON","weaponIndex":1,"reasoning":"..."} — 切换武器以应对远/近距离

战术原则：
- 弹药为 0 或过低时优先 RETREAT_AND_RELOAD。
- 血量低于 55 且场上有 medkit 时优先 SEEK_PICKUP。
- 优先集火距离近或已有视野(los:true)的威胁敌人；近距离用霰弹枪、远距离用狙击/步枪。`;
      },
      getStatePrompt: () => {
        const s = stateRef.current;
        const t = getFpsTheme(gameId);
        const p = s.player;

        const enemiesInfo = s.enemies
          .map((e) => {
            const dist = Math.hypot(e.x - p.x, e.y - p.y);
            const los = hasLineOfSight(t.map, p.x, p.y, e.x, e.y);
            return {
              targetId: e.id,
              name: e.name,
              isBoss: e.isBoss,
              hp: Math.round(e.hp),
              dist: Number(dist.toFixed(1)),
              los,
            };
          })
          .sort((a, b) => a.dist - b.dist);

        const pickupsInfo = s.pickups.map((pk) => ({
          pickupId: pk.id,
          kind: pk.kind,
          dist: Number(Math.hypot(pk.x - p.x, pk.y - p.y).toFixed(1)),
        }));

        const payload = {
          game: t.title,
          wave: `${s.wave}/${t.maxWaves}`,
          hp: `${Math.round(p.hp)}/${p.maxHp}`,
          currentWeapon: {
            weaponIndex: p.weaponIndex,
            name: t.weapons[p.weaponIndex].name,
            ammo: p.ammo[p.weaponIndex],
            maxAmmo: t.weapons[p.weaponIndex].magSize,
            reloading: p.reloadTimer > 0,
          },
          kills: s.kills,
          enemies: enemiesInfo.slice(0, 6),
          pickups: pickupsInfo,
        };

        return `当前 3D 雷达态势 JSON：\n${JSON.stringify(payload)}`;
      },
      localAction:()=>({action:"ENGAGE_TARGET"}),
      executeAIAction: (rawAction: Record<string, unknown>): ActionExecutionResult => {
        const s = stateRef.current;
        const t = getFpsTheme(gameId);
        const actionType = String(rawAction.action || "ENGAGE_TARGET").toUpperCase();
        const reason = String(rawAction.reasoning || "").slice(0, 56);

        if (s.status === "gameover" || s.status === "victory") {
          return { ok: false, summary: "对局已结束" };
        }
        if (s.status === "idle") s.status = "running";

        if (typeof rawAction.weaponIndex === "number") {
          const wIdx = Math.max(
            0,
            Math.min(t.weapons.length - 1, Math.round(rawAction.weaponIndex))
          );
          if (wIdx !== s.player.weaponIndex) {
            s.player.weaponIndex = wIdx;
            s.player.reloadTimer = 0;
          }
        }

        const strafeStr = String(rawAction.strafeDir || "right").toLowerCase();
        const strafeDir = strafeStr === "left" ? -1 : 1;

        if (actionType === "SWITCH_WEAPON") {
          const w = t.weapons[s.player.weaponIndex];
          s.aiOrder.reason = `切换 ${w.name} · ${reason}`;
          return { ok: true, summary: `已切换至 ${w.name}` };
        }

        if (actionType === "RETREAT_AND_RELOAD") {
          s.aiOrder = {
            mode: "RETREAT_AND_RELOAD",
            targetId: s.enemies[0]?.id ?? null,
            pickupId: null,
            strafeDir,
            reason: `后撤换弹 · ${reason}`,
          };
          if (s.player.reloadTimer <= 0) {
            s.player.reloadTimer = 1.1;
          }
          return { ok: true, summary: `执行战术撤退并装填 ${t.weapons[s.player.weaponIndex].name}` };
        }

        if (actionType === "SEEK_PICKUP") {
          const reqId = Number(rawAction.pickupId);
          const pk =
            s.pickups.find((item) => item.id === reqId) ?? s.pickups[0] ?? null;
          if (!pk) {
            // Fall back to engage
            const nearest = s.enemies[0] ?? null;
            s.aiOrder = {
              mode: "ENGAGE_TARGET",
              targetId: nearest?.id ?? null,
              pickupId: null,
              strafeDir,
              reason: "场上无补给，转入交战",
            };
            return { ok: true, summary: "补给已拾完，转为索敌交战" };
          }
          s.aiOrder = {
            mode: "SEEK_PICKUP",
            targetId: null,
            pickupId: pk.id,
            strafeDir,
            reason: `前往拾取 ${pk.kind === "medkit" ? "医疗包" : "弹药箱"} · ${reason}`,
          };
          return {
            ok: true,
            summary: `正在前往拾取 ${pk.kind === "medkit" ? "医疗包" : "弹药箱"} (#${pk.id})`,
          };
        }

        // ENGAGE_TARGET or STRAFE_AND_FIRE
        const reqTargetId = Number(rawAction.targetId);
        let target = s.enemies.find((e) => e.id === reqTargetId);
        if (!target && s.enemies.length > 0) {
          target = [...s.enemies].sort(
            (a, b) =>
              Math.hypot(a.x - s.player.x, a.y - s.player.y) -
              Math.hypot(b.x - s.player.x, b.y - s.player.y)
          )[0];
        }
        const mode =
          actionType === "STRAFE_AND_FIRE" ? "STRAFE_AND_FIRE" : "ENGAGE_TARGET";
        s.aiOrder = {
          mode,
          targetId: target?.id ?? null,
          pickupId: null,
          strafeDir,
          reason:
            mode === "STRAFE_AND_FIRE"
              ? `横移拉枪集火 #${target?.id ?? "-"} · ${reason}`
              : `锁定击杀 #${target?.id ?? "-"} (${target?.name ?? "敌人"}) · ${reason}`,
        };

        return {
          ok: true,
          summary: `${mode === "STRAFE_AND_FIRE" ? "横移压枪" : "主动交战"}：目标 #${target?.id ?? "-"}，武器 ${t.weapons[s.player.weaponIndex].name}`,
        };
      },
    }),
    [gameId, resetGame]
  );

  // 60FPS Raycast Render & Simulation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let telemetryAcc = 0;

    const tryMove = (
      map: number[][],
      x: number,
      y: number,
      dx: number,
      dy: number,
      radius = 0.28
    ): { x: number; y: number } => {
      let nx = x + dx;
      let ny = y + dy;
      if (
        isWall(map, nx + radius, y) ||
        isWall(map, nx - radius, y) ||
        isWall(map, nx, y + radius) ||
        isWall(map, nx, y - radius)
      ) {
        nx = x;
      }
      if (
        isWall(map, nx, ny + radius) ||
        isWall(map, nx, ny - radius) ||
        isWall(map, nx + radius, ny) ||
        isWall(map, nx - radius, ny)
      ) {
        ny = y;
      }
      return { x: nx, y: ny };
    };

    const update = (dt: number) => {
      const s = stateRef.current;
      const t = getFpsTheme(gameId);
      const p = s.player;

      if (!runningRef.current || s.status !== "running") return;

      p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      p.recoil = Math.max(0, p.recoil - dt * 5);
      p.muzzleFlash = Math.max(0, p.muzzleFlash - dt * 12);
      p.damageFlash = Math.max(0, p.damageFlash - dt * 2.5);
      p.hitmarker = Math.max(0, p.hitmarker - dt * 4);
      p.headshotBanner = Math.max(0, p.headshotBanner - dt * 1.4);

      if (p.reloadTimer > 0) {
        p.reloadTimer -= dt;
        if (p.reloadTimer <= 0) {
          p.reloadTimer = 0;
          p.ammo[p.weaponIndex] = t.weapons[p.weaponIndex].magSize;
        }
      }

      // Check wave clear
      if (s.enemies.length === 0) {
        if (s.wave >= t.maxWaves) {
          s.status = "victory";
          s.aiOrder.reason = "AI 已清剿全部波次敌人，任务圆满完成！";
          return;
        }
        s.wave += 1;
        p.hp = Math.min(p.maxHp, p.hp + 20);
        spawnWave(s.wave);
      }

      // Execute AI tactical directive
      const order = s.aiOrder;
      const weapon = t.weapons[p.weaponIndex];
      let moveForward = 0;
      let moveStrafe = 0;
      let wantFire = false;

      if (order.mode === "SEEK_PICKUP") {
        const pk = s.pickups.find((item) => item.id === order.pickupId) ?? s.pickups[0];
        if (pk) {
          const desired = Math.atan2(pk.y - p.y, pk.x - p.x);
          const diff = normalizeAngle(desired - p.angle);
          p.angle += Math.max(-4.2 * dt, Math.min(4.2 * dt, diff));
          moveForward = 1;
        }
      } else if (order.mode === "RETREAT_AND_RELOAD") {
        const nearest = [...s.enemies].sort(
          (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)
        )[0];
        if (nearest) {
          const desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const diff = normalizeAngle(desired - p.angle);
          p.angle += Math.max(-3.8 * dt, Math.min(3.8 * dt, diff));
          moveForward = -0.85;
          moveStrafe = order.strafeDir * 0.6;
        }
      } else if (order.mode === "ENGAGE_TARGET" || order.mode === "STRAFE_AND_FIRE") {
        let target = s.enemies.find((e) => e.id === order.targetId);
        if (!target && s.enemies.length > 0) {
          target = [...s.enemies].sort(
            (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)
          )[0];
          order.targetId = target.id;
        }
        if (target) {
          const dist = Math.hypot(target.x - p.x, target.y - p.y);
          const desired = Math.atan2(target.y - p.y, target.x - p.x);
          const diff = normalizeAngle(desired - p.angle);
          p.angle += Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
          const los = hasLineOfSight(t.map, p.x, p.y, target.x, target.y);

          if (!los) {
            moveForward = 0.9;
            moveStrafe = order.strafeDir * 0.7;
          } else if (order.mode === "STRAFE_AND_FIRE") {
            moveStrafe = order.strafeDir * 0.95;
            if (dist < 2.2) moveForward = -0.6;
            else if (dist > weapon.range * 0.85) moveForward = 0.6;
          } else {
            if (dist > Math.min(weapon.range * 0.72, 4.2)) moveForward = 0.85;
            else if (dist < 1.8) moveForward = -0.5;
            moveStrafe = order.strafeDir * 0.45;
          }

          if (los && Math.abs(diff) < 0.16 && dist <= weapon.range + 1.2) {
            wantFire = true;
          }
        }
      }

      // Apply player movement
      const playerSpeed = 2.65;
      const fx = Math.cos(p.angle) * moveForward - Math.sin(p.angle) * moveStrafe;
      const fy = Math.sin(p.angle) * moveForward + Math.cos(p.angle) * moveStrafe;
      if (Math.abs(fx) > 0.01 || Math.abs(fy) > 0.01) {
        const moved = tryMove(t.map, p.x, p.y, fx * playerSpeed * dt, fy * playerSpeed * dt);
        p.x = moved.x;
        p.y = moved.y;
        p.bobPhase += dt * 10;
      }

      // Collect pickups
      for (let i = s.pickups.length - 1; i >= 0; i--) {
        const pk = s.pickups[i];
        if (Math.hypot(pk.x - p.x, pk.y - p.y) < 0.75) {
          if (pk.kind === "medkit") {
            p.hp = Math.min(p.maxHp, p.hp + 40);
          } else {
            p.ammo = t.weapons.map((w) => w.magSize);
          }
          s.pickups.splice(i, 1);
        }
      }

      // Firing weapon
      if (wantFire && p.reloadTimer <= 0 && p.fireCooldown <= 0) {
        if (p.ammo[p.weaponIndex] <= 0) {
          p.reloadTimer = 1.15;
        } else {
          p.ammo[p.weaponIndex] -= 1;
          p.fireCooldown = 1 / weapon.fireRate;
          p.recoil = 1;
          p.muzzleFlash = 1;

          // Hitscan check against enemies near crosshair
          let bestEnemy: FpsEnemy | null = null;
          let bestDist = weapon.range + 1;
          for (const e of s.enemies) {
            const dist = Math.hypot(e.x - p.x, e.y - p.y);
            if (dist > bestDist) continue;
            const ang = Math.abs(normalizeAngle(Math.atan2(e.y - p.y, e.x - p.x) - p.angle));
            const hitCone = Math.min(0.24, 0.36 / Math.max(1, dist) + weapon.spread);
            if (ang <= hitCone && hasLineOfSight(t.map, p.x, p.y, e.x, e.y)) {
              bestDist = dist;
              bestEnemy = e;
            }
          }

          if (bestEnemy) {
            const isHeadshot =
              Math.abs(
                normalizeAngle(Math.atan2(bestEnemy.y - p.y, bestEnemy.x - p.x) - p.angle)
              ) < 0.055;
            const dmg = weapon.damage * (isHeadshot ? 1.55 : 1);
            bestEnemy.hp -= dmg;
            bestEnemy.hitFlash = 0.16;
            p.hitmarker = 1;
            if (isHeadshot) {
              p.headshotBanner = 1;
            }
            if (bestEnemy.hp <= 0) {
              s.kills += 1;
              if (isHeadshot) s.headshots += 1;
              s.score += bestEnemy.isBoss ? 500 : isHeadshot ? 150 : 100;
              s.enemies = s.enemies.filter((item) => item.id !== bestEnemy!.id);
            }
          }
        }
      }

      // Enemy AI & movement
      for (const e of s.enemies) {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy);
        const los = hasLineOfSight(t.map, e.x, e.y, p.x, p.y);

        if (dist > 1.7) {
          const stepX = (dx / dist) * e.speed * dt;
          const stepY = (dy / dist) * e.speed * dt;
          const moved = tryMove(t.map, e.x, e.y, stepX, stepY, 0.25);
          e.x = moved.x;
          e.y = moved.y;
        }

        e.attackCooldown -= dt;
        if (los && dist < 6.8 && e.attackCooldown <= 0) {
          e.attackCooldown = e.isBoss ? 1.1 : 1.55;
          const dmg = e.isBoss ? 11 : 6;
          p.hp = Math.max(0, p.hp - dmg);
          p.damageFlash = 0.85;
          if (p.hp <= 0) {
            s.status = "gameover";
            s.aiOrder.reason = "特勤干员阵亡，可点击重置让 AI 重新挑战";
          }
        }
      }
    };

    const render = () => {
      const s = stateRef.current;
      const t = getFpsTheme(gameId);
      const p = s.player;

      // Sky / Ceiling
      const ceilGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H / 2);
      ceilGrad.addColorStop(0, t.ceilingTop);
      ceilGrad.addColorStop(1, t.ceilingBot);
      ctx.fillStyle = ceilGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H / 2);

      // Floor
      const floorGrad = ctx.createLinearGradient(0, CANVAS_H / 2, 0, CANVAS_H);
      floorGrad.addColorStop(0, t.floorTop);
      floorGrad.addColorStop(1, t.floorBot);
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, CANVAS_H / 2, CANVAS_W, CANVAS_H / 2);

      // 3D Raycasting columns
      const numRays = 215;
      const colW = CANVAS_W / numRays;
      const zBuffer = new Float32Array(numRays);

      for (let i = 0; i < numRays; i++) {
        const rayAngle = p.angle - FOV / 2 + (i / numRays) * FOV;
        const cosA = Math.cos(rayAngle);
        const sinA = Math.sin(rayAngle);

        let dist = 0;
        let hitTile = 0;
        let hitX = p.x;
        let hitY = p.y;
        const stepSize = 0.04;

        while (dist < 16) {
          dist += stepSize;
          hitX = p.x + cosA * dist;
          hitY = p.y + sinA * dist;
          const mx = Math.floor(hitX);
          const my = Math.floor(hitY);
          if (my < 0 || my >= t.map.length || mx < 0 || mx >= t.map[0].length) {
            hitTile = 1;
            break;
          }
          if (t.map[my][mx] !== 0) {
            hitTile = t.map[my][mx];
            break;
          }
        }

        const perpDist = Math.max(0.2, dist * Math.cos(rayAngle - p.angle));
        zBuffer[i] = perpDist;

        const wallH = Math.min(CANVAS_H * 1.4, CANVAS_H / perpDist);
        const top = (CANVAS_H - wallH) / 2;

        // Procedural vertical seam shading
        const fracX = hitX - Math.floor(hitX);
        const fracY = hitY - Math.floor(hitY);
        const isEdge =
          fracX < 0.06 || fracX > 0.94 || fracY < 0.06 || fracY > 0.94;
        const shade = Math.max(0.18, 1 - perpDist / 13);
        const baseRgb = hitTile === 2 ? t.wallAccentRgb : t.wallRgb;
        const mul = isEdge ? shade * 0.72 : shade;

        ctx.fillStyle = `rgb(${Math.round(baseRgb[0] * mul)},${Math.round(
          baseRgb[1] * mul
        )},${Math.round(baseRgb[2] * mul)})`;
        ctx.fillRect(i * colW, top, colW + 1, wallH);

        // Horizontal accent trim line on walls
        ctx.fillStyle = `rgba(255,255,255,${(0.1 * shade).toFixed(2)})`;
        ctx.fillRect(i * colW, top + wallH * 0.48, colW + 1, Math.max(2, wallH * 0.03));
      }

      // Collect and depth-sort 3D billboards (enemies + pickups)
      type SpriteItem =
        | { kind: "enemy"; dist: number; data: FpsEnemy }
        | { kind: "pickup"; dist: number; data: FpsPickup };

      const sprites: SpriteItem[] = [
        ...s.enemies.map((e) => ({
          kind: "enemy" as const,
          dist: Math.hypot(e.x - p.x, e.y - p.y),
          data: e,
        })),
        ...s.pickups.map((pk) => ({
          kind: "pickup" as const,
          dist: Math.hypot(pk.x - p.x, pk.y - p.y),
          data: pk,
        })),
      ].sort((a, b) => b.dist - a.dist);

      for (const sp of sprites) {
        const sx = sp.data.x - p.x;
        const sy = sp.data.y - p.y;
        const angleToSprite = normalizeAngle(Math.atan2(sy, sx) - p.angle);
        if (Math.abs(angleToSprite) > FOV * 0.7) continue;

        const perpDist = Math.max(0.35, sp.dist * Math.cos(angleToSprite));
        const screenX = (0.5 + angleToSprite / FOV) * CANVAS_W;
        const rayIdx = Math.floor((screenX / CANVAS_W) * numRays);
        if (rayIdx >= 0 && rayIdx < numRays && zBuffer[rayIdx] < perpDist - 0.15) {
          continue;
        }

        if (sp.kind === "pickup") {
          const size = Math.min(110, 180 / perpDist);
          const y = CANVAS_H / 2 + size * 0.65;
          ctx.fillStyle = sp.data.kind === "medkit" ? "#10b981" : "#f59e0b";
          ctx.fillRect(screenX - size / 2, y - size / 2, size, size * 0.72);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.strokeRect(screenX - size / 2, y - size / 2, size, size * 0.72);
          ctx.fillStyle = "#ffffff";
          ctx.font = `bold ${Math.max(10, Math.round(size * 0.35))}px Inter, sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(sp.data.kind === "medkit" ? "+HP" : "+AMMO", screenX, y);
        } else {
          const e = sp.data;
          const scale = e.isBoss ? 1.28 : 1;
          const h = Math.min(CANVAS_H * 0.9, (340 * scale) / perpDist);
          const w = h * 0.52;
          const top = CANVAS_H / 2 - h * 0.45;

          // Body
          ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : t.enemyBody;
          ctx.fillRect(screenX - w * 0.36, top + h * 0.24, w * 0.72, h * 0.56);

          // Head / Visor
          ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#1e293b";
          ctx.beginPath();
          ctx.arc(screenX, top + h * 0.14, w * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = t.enemyAccent;
          ctx.fillRect(screenX - w * 0.16, top + h * 0.1, w * 0.32, h * 0.06);

          // Legs
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(screenX - w * 0.3, top + h * 0.78, w * 0.22, h * 0.22);
          ctx.fillRect(screenX + w * 0.08, top + h * 0.78, w * 0.22, h * 0.22);

          // Target lock bracket if AI is targeting this enemy
          if (s.aiOrder.targetId === e.id) {
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 2;
            ctx.strokeRect(screenX - w * 0.52, top - 6, w * 1.04, h + 10);
          }

          // Health bar + ID
          const ratio = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = "rgba(0,0,0,0.75)";
          ctx.fillRect(screenX - w * 0.45, top - 16, w * 0.9, 6);
          ctx.fillStyle = ratio > 0.4 ? "#22c55e" : "#f43f5e";
          ctx.fillRect(screenX - w * 0.45, top - 16, w * 0.9 * ratio, 6);

          ctx.fillStyle = "#f8fafc";
          ctx.font = "bold 11px JetBrains Mono, monospace";
          ctx.textAlign = "center";
          ctx.fillText(translate.current(`#${e.id} ${e.name}`), screenX, top - 22);
        }
      }

      // First-Person Weapon Viewmodel
      const weapon = t.weapons[p.weaponIndex];
      const bobX = Math.sin(p.bobPhase) * 6;
      const bobY = Math.abs(Math.cos(p.bobPhase)) * 6 + p.recoil * 18;
      const wx = CANVAS_W * 0.63 + bobX;
      const wy = CANVAS_H - 120 + bobY;

      if (p.muzzleFlash > 0) {
        ctx.fillStyle = `rgba(253, 224, 71, ${p.muzzleFlash})`;
        ctx.beginPath();
        ctx.arc(wx + 24, wy - 10, 32 * p.muzzleFlash, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "#1e293b";
      ctx.fillRect(wx, wy, 128, 36);
      ctx.fillStyle = weapon.color;
      ctx.fillRect(wx + 12, wy + 8, 96, 10);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(wx + 40, wy + 34, 42, 90);

      // Crosshair
      const cx = CANVAS_W / 2;
      const cy = CANVAS_H / 2;
      ctx.strokeStyle = p.hitmarker > 0 ? "#f43f5e" : "rgba(56, 189, 248, 0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx - 4, cy);
      ctx.moveTo(cx + 4, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy - 4);
      ctx.moveTo(cx, cy + 4);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();

      if (p.hitmarker > 0) {
        ctx.strokeStyle = "#f43f5e";
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy - 8);
        ctx.lineTo(cx + 8, cy + 8);
        ctx.moveTo(cx + 8, cy - 8);
        ctx.lineTo(cx - 8, cy + 8);
        ctx.stroke();
      }

      if (p.headshotBanner > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${p.headshotBanner})`;
        ctx.font = "bold 16px Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(translate.current("HEADSHOT! 爆头命中"), cx, cy - 32);
      }

      // Red damage vignette
      if (p.damageFlash > 0) {
        ctx.fillStyle = `rgba(225, 29, 72, ${p.damageFlash * 0.35})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Tactical Radar Minimap (Top-Right)
      const mmSize = 132;
      const mmX = CANVAS_W - mmSize - 14;
      const mmY = 14;
      const cell = mmSize / t.map.length;
      ctx.fillStyle = "rgba(7, 11, 20, 0.82)";
      ctx.fillRect(mmX - 4, mmY - 4, mmSize + 8, mmSize + 8);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mmX - 4, mmY - 4, mmSize + 8, mmSize + 8);

      for (let r = 0; r < t.map.length; r++) {
        for (let c = 0; c < t.map[r].length; c++) {
          if (t.map[r][c] !== 0) {
            ctx.fillStyle = t.map[r][c] === 2 ? "#475569" : "#334155";
            ctx.fillRect(mmX + c * cell, mmY + r * cell, cell, cell);
          }
        }
      }
      // Pickups on minimap
      for (const pk of s.pickups) {
        ctx.fillStyle = pk.kind === "medkit" ? "#10b981" : "#f59e0b";
        ctx.fillRect(mmX + pk.x * cell - 2.5, mmY + pk.y * cell - 2.5, 5, 5);
      }
      // Enemies on minimap
      for (const e of s.enemies) {
        ctx.fillStyle = e.isBoss ? "#facc15" : "#f43f5e";
        ctx.beginPath();
        ctx.arc(mmX + e.x * cell, mmY + e.y * cell, e.isBoss ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Player + FOV cone on minimap
      const px = mmX + p.x * cell;
      const py = mmY + p.y * cell;
      ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, 26, p.angle - FOV / 2, p.angle + FOV / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Top-Left HUD Banner
      ctx.fillStyle = "rgba(7, 11, 20, 0.78)";
      ctx.fillRect(14, 14, 285, 54);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.strokeRect(14, 14, 285, 54);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 13px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(translate.current(t.title), 24, 34);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11px JetBrains Mono, monospace";
      ctx.fillText(
        translate.current(`武器: ${weapon.name} | 弹药: ${
          p.reloadTimer > 0 ? "换弹中..." : `${p.ammo[p.weaponIndex]}/${weapon.magSize}`
        }`),
        24,
        55
      );

      if (s.status === "gameover" || s.status === "victory") {
        ctx.fillStyle = "rgba(7, 11, 20, 0.8)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = s.status === "victory" ? "#34d399" : "#fb7185";
        ctx.font = "bold 34px Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          translate.current(s.status === "victory" ? "AI 战术通关！" : "特勤阵亡 · MISSION FAILED"),
          CANVAS_W / 2,
          CANVAS_H / 2 - 14
        );
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "15px Inter, sans-serif";
        ctx.fillText(
          translate.current(`波次 ${s.wave}/${t.maxWaves} · 击杀 ${s.kills} · 爆头 ${s.headshots} · 得分 ${s.score}`),
          CANVAS_W / 2,
          CANVAS_H / 2 + 24
        );
      }
    };

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      update(rawDt * speedRef.current);
      render();

      telemetryAcc += rawDt;
      if (telemetryAcc >= 0.25) {
        telemetryAcc = 0;
        const s = stateRef.current;
        const t = getFpsTheme(gameId);
        onTelemetry({
          status: s.status,
          wave: s.wave,
          maxWaves: t.maxWaves,
          score: s.score,
          hp: Math.round(s.player.hp),
          maxHp: s.player.maxHp,
          resourceLabel: "弹药",
          resourceValue: s.player.ammo[s.player.weaponIndex],
          kills: s.kills,
          secondaryLabel: "爆头",
          secondaryValue: `${s.headshots}`,
          activeDirective: s.aiOrder.reason,
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [gameId, onTelemetry, spawnWave]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#070b14] shadow-2xl">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="block w-full h-auto select-none pointer-events-none"
      />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-rose-400/30 bg-slate-950/80 px-2.5 py-1 text-[11px] font-medium text-rose-300 backdrop-blur">
        {ui("3D FPS · 仅 AI 自动操控")}
      </div>
    </div>
  );
});
