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

interface TopWeapon {
  name: string;
  damage: number;
  fireRate: number;
  pellets: number;
  spread: number;
  speed: number;
  color: string;
  role: string;
}

const TOP_WEAPONS: TopWeapon[] = [
  { name: "双持冲锋枪", damage: 18, fireRate: 7.5, pellets: 1, spread: 0.08, speed: 520, color: "#38bdf8", role: "高频连射均衡输出" },
  { name: "量子散弹炮", damage: 22, fireRate: 2.0, pellets: 5, spread: 0.42, speed: 460, color: "#f97316", role: "扇形弹幕清群" },
  { name: "等离子重炮", damage: 55, fireRate: 2.2, pellets: 1, spread: 0.03, speed: 580, color: "#a855f7", role: "高伤穿透点杀Boss" },
  { name: "轨道激光束", damage: 34, fireRate: 5.0, pellets: 2, spread: 0.1, speed: 680, color: "#22d3ee", role: "超高速双束激光" },
];

interface TopEnemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  isBoss: boolean;
  shootTimer: number;
  color: string;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  damage: number;
  color: string;
  radius: number;
}

interface Orb {
  id: number;
  x: number;
  y: number;
  kind: "xp" | "heal";
}

interface UpgradeChoice {
  title: string;
  desc: string;
  effect: "dmg" | "spd" | "hp" | "firerate";
}

const UPGRADE_POOL: UpgradeChoice[] = [
  { title: "火力超载", desc: "全武器伤害 +22%", effect: "dmg" },
  { title: "脉冲推进", desc: "移动闪避速度 +16%", effect: "spd" },
  { title: "纳米修复", desc: "立即回复 40 生命 & 上限 +15", effect: "hp" },
  { title: "极速散热", desc: "全武器射速 +20%", effect: "firerate" },
];

interface TopShooterCanvasProps {
  isRunning: boolean;
  speedMultiplier: number;
  onTelemetry: (t: GameTelemetry) => void;
}

export const TopShooterCanvas = forwardRef<
  GameEngineHandle,
  TopShooterCanvasProps
>(function TopShooterCanvas({ isRunning, speedMultiplier, onTelemetry }, ref) {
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
    maxWaves: 18,
    score: 0,
    kills: 0,
    xp: 0,
    player: {
      x: CANVAS_W / 2,
      y: CANVAS_H / 2,
      angle: 0,
      hp: 100,
      maxHp: 100,
      speed: 195,
      weaponIndex: 0,
      fireCooldown: 0,
      dmgMult: 1,
      rateMult: 1,
      invuln: 0,
    },
    enemies: [] as TopEnemy[],
    bullets: [] as Bullet[],
    orbs: [] as Orb[],
    pendingUpgrades: [] as UpgradeChoice[],
    nextId: 1,
    aiOrder: {
      mode: "HOLD" as "HOLD" | "KITE_AND_SHOOT" | "DODGE_AND_COLLECT" | "FOCUS_BOSS",
      orbitDir: 1,
      reason: "等待 AI 启动下达俯视角战术指令",
    },
  });

  const spawnWave = useCallback((waveNum: number) => {
    const s = stateRef.current;
    const count = 5 + waveNum * 2;
    for (let i = 0; i < count; i++) {
      const edge = i % 4;
      let x = 40;
      let y = 40;
      if (edge === 0) {
        x = Math.random() * CANVAS_W;
        y = 25;
      } else if (edge === 1) {
        x = CANVAS_W - 25;
        y = Math.random() * CANVAS_H;
      } else if (edge === 2) {
        x = Math.random() * CANVAS_W;
        y = CANVAS_H - 25;
      } else {
        x = 25;
        y = Math.random() * CANVAS_H;
      }
      const isBoss = waveNum % 3 === 0 && i === count - 1;
      const maxHp = Math.round((isBoss ? 480 : 52) * (1 + (waveNum - 1) * 0.2));
      s.enemies.push({
        id: s.nextId++,
        x,
        y,
        hp: maxHp,
        maxHp,
        speed: isBoss ? 68 : 88 + Math.random() * 28,
        radius: isBoss ? 28 : 13,
        isBoss,
        shootTimer: isBoss ? 1.2 : 2.5 + Math.random() * 2,
        color: isBoss ? "#f43f5e" : i % 3 === 0 ? "#f59e0b" : "#c084fc",
      });
    }
  }, []);

  const resetGame = useCallback(() => {
    const s = stateRef.current;
    s.status = runningRef.current ? "running" : "idle";
    s.wave = 1;
    s.score = 0;
    s.kills = 0;
    s.xp = 0;
    s.player = {
      x: CANVAS_W / 2,
      y: CANVAS_H / 2,
      angle: 0,
      hp: 100,
      maxHp: 100,
      speed: 195,
      weaponIndex: 0,
      fireCooldown: 0,
      dmgMult: 1,
      rateMult: 1,
      invuln: 0,
    };
    s.enemies = [];
    s.bullets = [];
    s.orbs = [];
    s.pendingUpgrades = [];
    s.nextId = 1;
    s.aiOrder = {
      mode: "HOLD",
      orbitDir: 1,
      reason: "等待 AI 下达首个战术指令",
    };
    spawnWave(1);
  }, [spawnWave]);

  useEffect(() => {
    resetGame();
  }, [resetGame]);

  useEffect(() => {
    const s = stateRef.current;
    if (isRunning && s.status === "idle") s.status = "running";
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
        const wDesc = TOP_WEAPONS.map(
          (w, idx) => `- weaponIndex=${idx} (${w.name}): ${w.role}`
        ).join("\n");

        return `你是《Top-Shooter 俯视角肉鸽射击》的职业 AI 玩家。人类只观战，角色完全由你操控。
武器库：
${wDesc}

请每次严格返回一个合法 JSON 对象：
1. {"action":"KITE_AND_SHOOT","weaponIndex":1,"orbitDir":"cw","reasoning":"简短中文理由(<=28字)"} — 风筝走位并自动瞄准最近敌群开火
2. {"action":"FOCUS_BOSS","weaponIndex":2,"orbitDir":"ccw","reasoning":"..."} — 优先锁定场上 Boss 绕圈输出
3. {"action":"DODGE_AND_COLLECT","reasoning":"..."} — 优先规避弹幕并收集血球/经验球
4. {"action":"PICK_UPGRADE","upgradeIndex":0,"reasoning":"..."} — 当出现 pendingUpgrades 三选一时，必须优先选择强化 (0/1/2)`;
      },
      getStatePrompt: () => {
        const s = stateRef.current;
        const p = s.player;
        const boss = s.enemies.find((e) => e.isBoss);
        const stateObj: Record<string, unknown> = {
          game: "Top-Shooter",
          wave: `${s.wave}/${s.maxWaves}`,
          hp: `${Math.round(p.hp)}/${p.maxHp}`,
          currentWeapon: TOP_WEAPONS[p.weaponIndex].name,
          weaponIndex: p.weaponIndex,
          enemiesCount: s.enemies.length,
          enemyBulletsCount: s.bullets.filter((b) => !b.fromPlayer).length,
          bossPresent: boss
            ? { hp: Math.round(boss.hp), maxHp: boss.maxHp }
            : null,
          healOrbs: s.orbs.filter((o) => o.kind === "heal").length,
          xpOrbs: s.orbs.filter((o) => o.kind === "xp").length,
        };
        if (s.pendingUpgrades.length > 0) {
          stateObj.URGENT_pendingUpgrades = s.pendingUpgrades.map((u, idx) => ({
            upgradeIndex: idx,
            title: u.title,
            desc: u.desc,
          }));
        }
        return `当前俯视角战场 JSON：\n${JSON.stringify(stateObj)}`;
      },
      localAction:()=>stateRef.current.pendingUpgrades.length?{action:"PICK_UPGRADE",upgradeIndex:0}:{action:"KITE_AND_SHOOT"},
      executeAIAction: (rawAction: Record<string, unknown>): ActionExecutionResult => {
        const s = stateRef.current;
        const actionType = String(rawAction.action || "KITE_AND_SHOOT").toUpperCase();
        const reason = String(rawAction.reasoning || "").slice(0, 56);

        if (s.status === "gameover" || s.status === "victory") {
          return { ok: false, summary: "对局已结束" };
        }
        if (s.status === "idle") s.status = "running";

        if (actionType === "PICK_UPGRADE" && s.pendingUpgrades.length > 0) {
          const idx = Math.max(
            0,
            Math.min(s.pendingUpgrades.length - 1, Number(rawAction.upgradeIndex ?? 0))
          );
          const up = s.pendingUpgrades[idx];
          if (up.effect === "dmg") s.player.dmgMult += 0.22;
          if (up.effect === "spd") s.player.speed *= 1.16;
          if (up.effect === "firerate") s.player.rateMult += 0.2;
          if (up.effect === "hp") {
            s.player.maxHp += 15;
            s.player.hp = Math.min(s.player.maxHp, s.player.hp + 40);
          }
          s.pendingUpgrades = [];
          s.wave += 1;
          spawnWave(s.wave);
          s.aiOrder.reason = `选择强化【${up.title}】并进入第 ${s.wave} 波`;
          return { ok: true, summary: `已选择强化【${up.title}】(${up.desc})` };
        }

        if (typeof rawAction.weaponIndex === "number") {
          s.player.weaponIndex = Math.max(
            0,
            Math.min(TOP_WEAPONS.length - 1, Math.round(rawAction.weaponIndex))
          );
        }

        const orbitDir = String(rawAction.orbitDir || "cw").toLowerCase() === "ccw" ? -1 : 1;

        if (actionType === "FOCUS_BOSS") {
          s.aiOrder = {
            mode: "FOCUS_BOSS",
            orbitDir,
            reason: `集火 Boss (${TOP_WEAPONS[s.player.weaponIndex].name}) · ${reason}`,
          };
          return { ok: true, summary: `切换至集火 Boss 模式，使用 ${TOP_WEAPONS[s.player.weaponIndex].name}` };
        }

        if (actionType === "DODGE_AND_COLLECT") {
          s.aiOrder = {
            mode: "DODGE_AND_COLLECT",
            orbitDir,
            reason: `躲避弹幕搜集补给 · ${reason}`,
          };
          return { ok: true, summary: "执行高机动闪避与补给拾取" };
        }

        s.aiOrder = {
          mode: "KITE_AND_SHOOT",
          orbitDir,
          reason: `风筝输出 (${TOP_WEAPONS[s.player.weaponIndex].name}) · ${reason}`,
        };
        return {
          ok: true,
          summary: `执行风筝射击，武器：${TOP_WEAPONS[s.player.weaponIndex].name}`,
        };
      },
    }),
    [resetGame, spawnWave]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let telemetryAcc = 0;

    const update = (dt: number) => {
      const s = stateRef.current;
      const p = s.player;
      if (!runningRef.current || s.status !== "running") return;
      if (s.pendingUpgrades.length > 0) return;

      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      p.fireCooldown = Math.max(0, p.fireCooldown - dt);

      // Wave clear check
      if (s.enemies.length === 0) {
        if (s.wave >= s.maxWaves) {
          s.status = "victory";
          s.aiOrder.reason = "AI 成功通关全部 18 波肉鸽挑战！";
          return;
        }
        const shuffled = [...UPGRADE_POOL].sort(() => Math.random() - 0.5);
        s.pendingUpgrades = shuffled.slice(0, 3);
        s.aiOrder.reason = "波次清空！等待 AI 选择三选一强化";
        return;
      }

      // AI Steering based on LLM tactical mode
      let vx = 0;
      let vy = 0;
      if (s.aiOrder.mode !== "HOLD") {
        // Repulsion from enemies and enemy bullets
        for (const e of s.enemies) {
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 165) {
            const w = (165 - d) / 165;
            vx += (dx / d) * w * 2.4;
            vy += (dy / d) * w * 2.4;
            // Orbit tangent
            vx += (-dy / d) * s.aiOrder.orbitDir * 0.9;
            vy += (dx / d) * s.aiOrder.orbitDir * 0.9;
          }
        }
        for (const b of s.bullets) {
          if (b.fromPlayer) continue;
          const dx = p.x - b.x;
          const dy = p.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 110) {
            vx += (dx / d) * 3.0;
            vy += (dy / d) * 3.0;
          }
        }

        // Pull toward center softly to avoid corners
        vx += ((CANVAS_W / 2 - p.x) / CANVAS_W) * 0.9;
        vy += ((CANVAS_H / 2 - p.y) / CANVAS_H) * 0.9;

        // Collect orbs in DODGE_AND_COLLECT
        if (s.aiOrder.mode === "DODGE_AND_COLLECT" && s.orbs.length > 0) {
          const targetOrb =
            s.orbs.find((o) => o.kind === "heal") ?? s.orbs[0];
          const dx = targetOrb.x - p.x;
          const dy = targetOrb.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          vx += (dx / d) * 2.2;
          vy += (dy / d) * 2.2;
        }

        const mag = Math.hypot(vx, vy);
        if (mag > 0.05) {
          p.x = Math.max(24, Math.min(CANVAS_W - 24, p.x + (vx / mag) * p.speed * dt));
          p.y = Math.max(24, Math.min(CANVAS_H - 24, p.y + (vy / mag) * p.speed * dt));
        }

        // Aim & Shoot
        let target: TopEnemy | undefined;
        if (s.aiOrder.mode === "FOCUS_BOSS") {
          target = s.enemies.find((e) => e.isBoss);
        }
        if (!target) {
          target = [...s.enemies].sort(
            (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)
          )[0];
        }
        if (target) {
          p.angle = Math.atan2(target.y - p.y, target.x - p.x);
          const weapon = TOP_WEAPONS[p.weaponIndex];
          if (p.fireCooldown <= 0) {
            p.fireCooldown = 1 / (weapon.fireRate * p.rateMult);
            for (let k = 0; k < weapon.pellets; k++) {
              const offset =
                weapon.pellets === 1
                  ? (Math.random() - 0.5) * weapon.spread
                  : -weapon.spread / 2 + (weapon.spread * k) / (weapon.pellets - 1);
              const a = p.angle + offset;
              s.bullets.push({
                x: p.x + Math.cos(a) * 16,
                y: p.y + Math.sin(a) * 16,
                vx: Math.cos(a) * weapon.speed,
                vy: Math.sin(a) * weapon.speed,
                fromPlayer: true,
                damage: weapon.damage * p.dmgMult,
                color: weapon.color,
                radius: weapon.pellets === 1 ? 5 : 4,
              });
            }
          }
        }
      }

      // Enemies update
      for (const e of s.enemies) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.x += (dx / d) * e.speed * dt;
        e.y += (dy / d) * e.speed * dt;

        if (d < e.radius + 14 && p.invuln <= 0) {
          p.hp = Math.max(0, p.hp - (e.isBoss ? 14 : 8));
          p.invuln = 0.55;
          if (p.hp <= 0) {
            s.status = "gameover";
            s.aiOrder.reason = "角色阵亡，可点击重置让 AI 重新挑战";
          }
        }

        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          if (e.isBoss) {
            e.shootTimer = 1.65;
            const ring = 8;
            for (let r = 0; r < ring; r++) {
              const a = (Math.PI * 2 * r) / ring + performance.now() * 0.001;
              s.bullets.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 175,
                vy: Math.sin(a) * 175,
                fromPlayer: false,
                damage: 9,
                color: "#fb7185",
                radius: 5.5,
              });
            }
          } else {
            e.shootTimer = 2.8 + Math.random();
            const a = Math.atan2(dy, dx);
            s.bullets.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * 190,
              vy: Math.sin(a) * 190,
              fromPlayer: false,
              damage: 7,
              color: "#f97316",
              radius: 4,
            });
          }
        }
      }

      // Bullets update
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < -10 || b.x > CANVAS_W + 10 || b.y < -10 || b.y > CANVAS_H + 10) {
          s.bullets.splice(i, 1);
          continue;
        }
        if (b.fromPlayer) {
          let hit = false;
          for (let j = s.enemies.length - 1; j >= 0; j--) {
            const e = s.enemies[j];
            if (Math.hypot(b.x - e.x, b.y - e.y) <= e.radius + b.radius) {
              e.hp -= b.damage;
              hit = true;
              if (e.hp <= 0) {
                s.kills += 1;
                s.score += e.isBoss ? 500 : 80;
                s.orbs.push({
                  id: s.nextId++,
                  x: e.x,
                  y: e.y,
                  kind: e.isBoss || Math.random() < 0.16 ? "heal" : "xp",
                });
                s.enemies.splice(j, 1);
              }
              break;
            }
          }
          if (hit) s.bullets.splice(i, 1);
        } else {
          if (Math.hypot(b.x - p.x, b.y - p.y) <= 14 + b.radius && p.invuln <= 0) {
            p.hp = Math.max(0, p.hp - b.damage);
            p.invuln = 0.4;
            s.bullets.splice(i, 1);
            if (p.hp <= 0) {
              s.status = "gameover";
              s.aiOrder.reason = "弹幕击毁，可重置继续挑战";
            }
          }
        }
      }

      // Orbs magnet & pickup
      for (let i = s.orbs.length - 1; i >= 0; i--) {
        const o = s.orbs[i];
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        if (d < 95) {
          o.x += ((p.x - o.x) / (d || 1)) * 220 * dt;
          o.y += ((p.y - o.y) / (d || 1)) * 220 * dt;
        }
        if (d < 22) {
          if (o.kind === "heal") {
            p.hp = Math.min(p.maxHp, p.hp + 18);
          } else {
            s.xp += 15;
            s.score += 25;
          }
          s.orbs.splice(i, 1);
        }
      }
    };

    const render = () => {
      const s = stateRef.current;
      const p = s.player;

      // Arena floor
      const grad = ctx.createRadialGradient(
        CANVAS_W / 2,
        CANVAS_H / 2,
        60,
        CANVAS_W / 2,
        CANVAS_H / 2,
        520
      );
      grad.addColorStop(0, "#151c36");
      grad.addColorStop(1, "#090d1a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Isometric-style grid
      ctx.strokeStyle = "rgba(168, 85, 247, 0.1)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= CANVAS_W; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_H);
        ctx.stroke();
      }
      for (let y = 0; y <= CANVAS_H; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_W, y);
        ctx.stroke();
      }

      // Orbs
      for (const o of s.orbs) {
        ctx.fillStyle = o.kind === "heal" ? "#10b981" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.kind === "heal" ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enemies (with 3D drop shadows)
      for (const e of s.enemies) {
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.radius * 0.85, e.radius * 0.9, e.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = e.isBoss ? 3 : 1.5;
        ctx.stroke();

        const bw = e.radius * 2.3;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw, 5);
        ctx.fillStyle = e.isBoss ? "#facc15" : "#22c55e";
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw * ratio, 5);
        if (e.isBoss) {
          ctx.fillStyle = "#fde047";
          ctx.font = "bold 11px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("WAVE BOSS", e.x, e.y - e.radius - 18);
        }
      }

      // Player
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 13, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.invuln > 0 ? "#fb7185" : "#22d3ee";
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(8, -4, 16, 8);
      ctx.restore();

      // Bullets
      for (const b of s.bullets) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // HUD Pill
      ctx.fillStyle = "rgba(7, 11, 20, 0.78)";
      ctx.fillRect(14, 14, 270, 34);
      ctx.strokeStyle = "rgba(168, 85, 247, 0.45)";
      ctx.strokeRect(14, 14, 270, 34);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(
        translate.current(`Top-Shooter · 武器: ${TOP_WEAPONS[p.weaponIndex].name}`),
        24,
        35
      );

      // Pending Upgrades Overlay
      if (s.pendingUpgrades.length > 0) {
        ctx.fillStyle = "rgba(7, 11, 20, 0.82)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = "#c084fc";
        ctx.font = "bold 20px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(translate.current("肉鸽升级强化 · 等待 AI 自主三选一"), CANVAS_W / 2, 130);

        s.pendingUpgrades.forEach((u, idx) => {
          const cw = 210;
          const ch = 155;
          const cx = CANVAS_W / 2 - 335 + idx * 230;
          const cy = 170;
          ctx.fillStyle = "#11192e";
          ctx.fillRect(cx, cy, cw, ch);
          ctx.strokeStyle = "#a855f7";
          ctx.lineWidth = 2;
          ctx.strokeRect(cx, cy, cw, ch);
          ctx.fillStyle = "#e9d5ff";
          ctx.font = "bold 12px JetBrains Mono, monospace";
          ctx.fillText(`UPGRADE #${idx}`, cx + cw / 2, cy + 32);
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 17px Inter, sans-serif";
          ctx.fillText(translate.current(u.title), cx + cw / 2, cy + 72);
          ctx.fillStyle = "#cbd5e1";
          ctx.font = "12px Inter, sans-serif";
          ctx.fillText(translate.current(u.desc), cx + cw / 2, cy + 110);
        });
      }

      if (s.status === "gameover" || s.status === "victory") {
        ctx.fillStyle = "rgba(7, 11, 20, 0.8)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = s.status === "victory" ? "#34d399" : "#fb7185";
        ctx.font = "bold 34px Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          translate.current(s.status === "victory" ? "AI 肉鸽通关！" : "战斗结束 · GAME OVER"),
          CANVAS_W / 2,
          CANVAS_H / 2 - 14
        );
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "15px Inter, sans-serif";
        ctx.fillText(
          translate.current(`波次 ${s.wave}/${s.maxWaves} · 击杀 ${s.kills} · 得分 ${s.score}`),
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
        onTelemetry({
          status: s.status,
          wave: s.wave,
          maxWaves: s.maxWaves,
          score: s.score,
          hp: Math.round(s.player.hp),
          maxHp: s.player.maxHp,
          resourceLabel: "经验",
          resourceValue: s.xp,
          kills: s.kills,
          secondaryLabel: "伤害倍率",
          secondaryValue: `${Math.round(s.player.dmgMult * 100)}%`,
          activeDirective: s.aiOrder.reason,
          urgentPrompt: s.pendingUpgrades.length > 0,
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [onTelemetry, spawnWave]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#070b14] shadow-2xl">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="block w-full h-auto select-none pointer-events-none"
      />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-purple-400/30 bg-slate-950/80 px-2.5 py-1 text-[11px] font-medium text-purple-300 backdrop-blur">
        {ui("俯视角弹幕 · 仅 AI 自动操控")}
      </div>
    </div>
  );
});
