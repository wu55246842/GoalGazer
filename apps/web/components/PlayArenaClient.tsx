"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GameDefinition, getCategoryBySlug } from "@/lib/catalog";
import {
  OPENROUTER_MODELS,
  STRATEGY_LABELS,
  StrategyPreset,
  requestAIDecision,
} from "@/lib/openrouter";
import { useOpenRouter } from "@/components/OpenRouterProvider";
import { GameEngineHandle, GameTelemetry } from "@/components/games/types";
import { FrameGame } from "@/components/games/FrameGame";
import { TowerDefenseCanvas } from "@/components/games/TowerDefenseCanvas";
import { FpsRaycastCanvas } from "@/components/games/FpsRaycastCanvas";
import { TopShooterCanvas } from "@/components/games/TopShooterCanvas";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  ExternalLink,
  FastForward,
  Flame,
  Heart,
  KeyRound,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trophy,
  Zap,
} from "lucide-react";

interface DecisionLogEntry {
  id: number;
  time: string;
  actionName: string;
  reasoning: string;
  resultText: string;
  ok: boolean;
  latencyMs: number;
  tokens: number;
  model: string;
  rawJson: string;
}

export function PlayArenaClient({ game }: { game: GameDefinition }) {
  const category = getCategoryBySlug(game.category);
  const { config, updateConfig, activeModel, hasApiKey, setIsSettingsOpen } =
    useOpenRouter();

  const turnBased = game.engine === "turn-based";
  const embedded = turnBased || game.engine === "original";
  const [ready, setReady] = useState(!embedded);
  const engineRef = useRef<GameEngineHandle | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isRunningRef = useRef(false);
  const isThinkingRef = useRef(false);
  const configRef = useRef(config);
  configRef.current = config;

  const [isRunning, setIsRunning] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [inlineKey, setInlineKey] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<DecisionLogEntry[]>([]);
  const [totalTokens, setTotalTokens] = useState(0);
  const [totalLatency, setTotalLatency] = useState(0);
  const [decisionCount, setDecisionCount] = useState(0);
  const avgLatency = decisionCount ? Math.round(totalLatency / decisionCount) : 0;
  const [telemetry, setTelemetry] = useState<GameTelemetry>({
    status: "idle",
    wave: 1,
    maxWaves: 20,
    score: 0,
    hp: 100,
    maxHp: 100,
    resourceLabel: game.category === "tower-defense" ? "金币" : "弹药",
    resourceValue: 0,
    kills: 0,
    activeDirective: "点击「启动 AI 自动游玩」由 OpenRouter 大模型全自动接管",
  });

  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  const stopAI = useCallback(() => {
    if (isRunningRef.current) engineRef.current?.setRunning?.(false);
    isRunningRef.current = false;
    setIsRunning(false);
    setIsThinking(false);
    isThinkingRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const handleTelemetry = useCallback((t: GameTelemetry) => {
    setTelemetry(t);
    if ((t.status === "gameover" || t.status === "victory") && isRunningRef.current) {
      stopAI();
    }
  }, [stopAI]);

  const handleError = useCallback((message: string) => {
    stopAI();
    setErrorMsg(message);
  }, [stopAI]);

  const runSingleDecision = useCallback(async (): Promise<boolean> => {
    if (isThinkingRef.current) return false;
    const engine = engineRef.current;
    if (!engine) return false;

    const currentConfig = configRef.current;
    if (!currentConfig.apiKey.trim()) {
      setErrorMsg("请先填入你的 OpenRouter API Key 后再启动 AI 自动游玩。");
      stopAI();
      return false;
    }

    isThinkingRef.current = true;
    setIsThinking(true);
    setErrorMsg(null);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = setTimeout(() => {
      if (abortRef.current === controller) handleError("决策超时，已暂停托管。请检查模型后继续。");
    }, 60000);

    try {
      const systemPrompt = engine.getSystemPrompt();
      const statePrompt = engine.getStatePrompt();
      const snapshot = currentConfig.visionEnabled
        ? engine.captureSnapshot()
        : null;

      const res = await requestAIDecision({
        config: currentConfig,
        systemPrompt,
        statePrompt,
        imageDataUrl: snapshot,
        signal: controller.signal,
        onUsage: tokens => {
          if (!controller.signal.aborted) setTotalTokens(prev => prev + tokens);
        },
      });

      if (controller.signal.aborted || engineRef.current !== engine) return false;
      const exec = await engine.executeAIAction(res.action);
      if (controller.signal.aborted) return false;
      const actionName = String(res.action.action ?? "ACTION").toUpperCase();
      const reasoning = String(
        res.action.reasoning ?? exec.summary ?? "执行战术操作"
      );

      const nowStr = new Date().toLocaleTimeString("zh-CN", {
        hour12: false,
      });

      setDecisionCount(prev => prev + 1);
      setTotalLatency(prev => prev + res.latencyMs);

      setLogs((prev) => [
        {
          id: Date.now() + Math.random(),
          time: nowStr,
          actionName,
          reasoning,
          resultText: (res.retried ? "已自动重试一次 · " : "") + exec.summary,
          ok: exec.ok,
          latencyMs: res.latencyMs,
          tokens: res.totalTokens,
          model: res.model,
          rawJson: JSON.stringify(res.action),
        },
        ...prev.slice(0, 39),
      ]);

      if (engine.setRunning && !exec.ok) {
        handleError(exec.summary);
        return false;
      }
      return true;
    } catch (err) {
      if (!controller.signal.aborted) {
        handleError(err instanceof Error ? err.message : String(err));
      }
      return false;
    } finally {
      clearTimeout(timeout);
      if (abortRef.current === controller) {
        abortRef.current = null;
        isThinkingRef.current = false;
        setIsThinking(false);
      }
    }
  }, [handleError, stopAI]);

  const scheduleNextLoop = useCallback(() => {
    if (!isRunningRef.current) return;
    const urgent = telemetryRef.current.urgentPrompt;
    const delay = urgent ? 650 : configRef.current.decisionIntervalMs;
    timerRef.current = setTimeout(async () => {
      if (!isRunningRef.current) return;
      const ok = await runSingleDecision();
      if (ok && isRunningRef.current) {
        scheduleNextLoop();
      }
    }, delay);
  }, [runSingleDecision]);

  const clearStats = () => {
    setLogs([]);
    setDecisionCount(0);
    setTotalTokens(0);
    setTotalLatency(0);
  };

  const handleStart = async () => {
    if (!ready || isRunningRef.current || isThinkingRef.current) return;
    if (!config.apiKey.trim()) {
      setErrorMsg("请先在下方输入你的 OpenRouter API Key（或点击右上角配置）。");
      return;
    }
    if (telemetry.status === "gameover" || telemetry.status === "victory") {
      engineRef.current?.reset();
      clearStats();
    }
    setErrorMsg(null);
    isRunningRef.current = true;
    setIsRunning(true);

    if (engineRef.current?.setRunning) {
      engineRef.current.setRunning(true);
      return; // The game requests a decision when a playable choice appears.
    }
    const ok = await runSingleDecision();
    if (ok && isRunningRef.current) {
      scheduleNextLoop();
    }
  };

  const handleReset = () => {
    stopAI();
    engineRef.current?.reset();
    setErrorMsg(null);
    clearStats();
  };

  useEffect(() => {
    return () => {
      stopAI();
    };
  }, [stopAI]);

  const handleSaveInlineKey = () => {
    if (!inlineKey.trim()) return;
    updateConfig({ apiKey: inlineKey.trim() });
    setInlineKey("");
    setErrorMsg(null);
  };

  return (
    <div className={`mx-auto px-4 sm:px-6 lg:px-8 py-6 ${embedded ? "max-w-[1680px]" : "max-w-[1440px]"}`}>
      {/* Top Arena Breadcrumb & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href={`/category/${game.category}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 font-medium text-slate-300 hover:border-sky-400/50 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回{category?.name ?? "列表"}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
          <span className="font-display text-sm font-bold text-white">
            {game.cnName}
          </span>
          <span className="rounded-full border border-purple-400/35 bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-purple-200 inline-flex items-center gap-1">
            <Bot className="h-3 w-3" />
            仅 AI 自动游玩
          </span>
        </div>

        {/* Speed & Model Quick Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {embedded ? (
            <span className="text-xs font-medium text-emerald-300">{turnBased ? "本站原创 · 逐回合决策" : "原版游戏 · 按需决策"}</span>
          ) : (
            <div className="inline-flex items-center rounded-xl border border-slate-800 bg-slate-900/80 p-1">
              <span className="px-2 text-[11px] text-slate-400 inline-flex items-center gap-1">
                <FastForward className="h-3 w-3" /> 倍速
              </span>
              {([1, 2, 4] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition ${
                    speed === sp
                      ? "bg-sky-500 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 transition"
          >
            <Settings2 className="h-3.5 w-3.5 text-sky-400" />
            <span className="font-mono max-w-[160px] truncate">
              {activeModel}
            </span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Arena */}
      <div className={`grid grid-cols-1 gap-6 items-start ${embedded ? "lg:grid-cols-[minmax(0,1fr)_clamp(340px,25vw,420px)]" : "xl:grid-cols-12"}`}>
        {/* LEFT: Canvas & Live Telemetry (8 cols) */}
        <div className={`min-w-0 space-y-4 ${embedded ? "" : "xl:col-span-8"}`}>
          {/* Telemetry HUD Strip */}
          {ready && game.frameHeight && (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-[#0d1426] p-3 text-center">
              {[[telemetry.resourceLabel, telemetry.resourceValue], [telemetry.secondaryLabel, telemetry.secondaryValue],
                ["已执行", telemetry.wave]].map(([label,value]) => (
                <div key={label} className="text-xs text-slate-400">{label}
                  <div className="mt-1 text-sm font-semibold text-sky-200">{value}</div>
                </div>
              ))}
            </div>
          )}
          {ready && !game.frameHeight && !turnBased && <div className={`${embedded ? "hidden sm:grid" : "grid"} grid-cols-2 sm:grid-cols-5 gap-3`}>
            <div className="rounded-xl border border-slate-800 bg-[#0d1426] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                当前波次
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-white">
                {telemetry.wave}
                <span className="text-xs text-slate-500">
                  /{telemetry.maxWaves ?? "∞"}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1426] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Heart className="h-3.5 w-3.5 text-rose-400" />
                生命 / 护盾
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-white">
                {telemetry.hp}
                <span className="text-xs text-slate-500">
                  /{telemetry.maxHp}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1426] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Coins className="h-3.5 w-3.5 text-yellow-400" />
                {telemetry.resourceLabel}
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-yellow-300">
                {telemetry.resourceValue}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1426] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Trophy className="h-3.5 w-3.5 text-sky-400" />
                {telemetry.score === null ? "累计击杀" : "得分 / 击杀"}
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-sky-300">
                {telemetry.score ?? telemetry.kills}
                {telemetry.score !== null && <span className="ml-1.5 text-xs text-slate-400">
                  ({telemetry.kills}杀)
                </span>}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-800 bg-[#0d1426] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                {telemetry.secondaryLabel ?? "AI 状态"}
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-300">
                {telemetry.secondaryValue ?? (isRunning ? "ON" : "IDLE")}
              </div>
            </div>
          </div>}

          {embedded && (
            <FrameGame
              key={game.id}
              ref={engineRef}
              id={game.id}
              title={game.cnName}
              turnBased={turnBased}
              frameHeight={game.frameHeight}
              vision={config.visionEnabled}
              onReady={setReady}
              onTelemetry={handleTelemetry}
              onDecision={() => { if (isRunningRef.current) void runSingleDecision(); }}
              onToggle={() => {
                if (isRunningRef.current) stopAI();
                else if (!hasApiKey) setIsSettingsOpen(true);
                else void handleStart();
              }}
              onError={handleError}
            />
          )}

          {/* Game Canvas */}
          {game.engine === "tower-defense" && (
            <TowerDefenseCanvas
              ref={engineRef}
              gameId={game.id}
              isRunning={isRunning}
              speedMultiplier={speed}
              onTelemetry={handleTelemetry}
            />
          )}
          {game.engine === "fps-raycast" && (
            <FpsRaycastCanvas
              ref={engineRef}
              gameId={game.id}
              isRunning={isRunning}
              speedMultiplier={speed}
              onTelemetry={handleTelemetry}
            />
          )}
          {game.engine === "top-shooter" && (
            <TopShooterCanvas
              ref={engineRef}
              isRunning={isRunning}
              speedMultiplier={speed}
              onTelemetry={handleTelemetry}
            />
          )}

          {/* Current AI Directive Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/5 px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  isThinking
                    ? "bg-purple-500/20 text-purple-300"
                    : isRunning
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {isThinking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Bot className="h-4 w-4" />
                )}
              </span>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  当前 AI 实时战术指令
                </div>
                <div className="text-xs sm:text-sm font-medium text-sky-100">
                  {telemetry.activeDirective}
                </div>
              </div>
            </div>

            <div className="flex max-w-full flex-wrap items-center gap-2">
              {game.engine === "original" && (
                <a href={`/arcade/${game.id}.LICENSE.txt`} target="_blank" rel="noreferrer"
                  className="text-xs text-slate-400 hover:text-white">许可声明</a>
              )}
              <a
                href={game.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full break-all items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 font-mono text-[11px] text-slate-300 hover:border-sky-400/50 hover:text-sky-300 transition"
              >
                <span>{turnBased ? "源码" : embedded ? "原版" : "开源灵感"} · {game.sourceRepo}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        {/* RIGHT: OpenRouter AI Autopilot Console (4 cols) */}
        <div className={`flex min-w-0 flex-col rounded-2xl border border-slate-800 bg-[#0d1426] overflow-hidden shadow-2xl ${embedded ? "lg:sticky lg:top-20" : "xl:col-span-4"}`}>
          {/* Console Header */}
          <div className="border-b border-slate-800 bg-gradient-to-r from-sky-500/10 via-purple-500/10 to-transparent px-5 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-400" />
                <h2 className="font-display text-base font-bold text-white">
                  OpenRouter AI 托管控制台
                </h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  isThinking
                    ? "bg-purple-500/25 text-purple-200 animate-pulse"
                    : isRunning
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {isThinking ? "正在决策" : isRunning ? "托管中" :
                  telemetry.status === "idle" ? "待启动" :
                  telemetry.status === "gameover" || telemetry.status === "victory" ? "已结束" : "已暂停"}
              </span>
            </div>

            {/* Inline API Key Input if missing */}
            {!hasApiKey && (
              <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 mb-2">
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                  填入 OpenRouter API Key 即可启动 AI 游玩
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={inlineKey}
                    onChange={(e) => setInlineKey(e.target.value)}
                    placeholder="sk-or-v1-..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveInlineKey}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
                  >
                    保存
                  </button>
                </div>
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="mt-4 flex gap-2">
              {!isRunning ? (
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={!ready || isThinking}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-500/25 hover:brightness-110 transition"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {!ready ? "等待游戏就绪" : embedded && telemetry.status === "running"
                    ? "继续 AI 托管" : "启动 AI 自动游玩"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopAI}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500/20 border border-amber-400/40 px-4 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-500/30 transition"
                >
                  <Pause className="h-4 w-4" />
                  暂停 AI 托管
                </button>
              )}

              <button
                type="button"
                onClick={handleReset}
                disabled={!ready}
                title="重置对局"
                className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-slate-200 hover:bg-slate-700 transition"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Inline Model & Strategy Selectors */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  OpenRouter 模型
                </label>
                <select
                  value={config.customModel.trim() ? "__custom__" : config.model}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") {
                      setIsSettingsOpen(true);
                    } else {
                      updateConfig({ model: e.target.value, customModel: "" });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {OPENROUTER_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                  {config.customModel.trim() && (
                    <option value="__custom__">
                      自定义: {config.customModel}
                    </option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  AI 战术风格
                </label>
                <select
                  value={config.strategy}
                  onChange={(e) =>
                    updateConfig({
                      strategy: e.target.value as StrategyPreset,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {(Object.keys(STRATEGY_LABELS) as StrategyPreset[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {STRATEGY_LABELS[k].name}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-950/60 p-2.5 text-center border border-slate-800/80">
              <div>
                <div className="text-[10px] text-slate-500">决策次数</div>
                <div className="font-mono text-xs font-bold text-white">
                  {decisionCount}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">平均延迟</div>
                <div className="font-mono text-xs font-bold text-sky-300">
                  {avgLatency}ms
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">累计 Token</div>
                <div className="font-mono text-xs font-bold text-purple-300">
                  {totalTokens}
                </div>
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}

          {/* Decision Feed */}
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Terminal className="h-3.5 w-3.5 text-sky-400" />
              AI 决策记录
            </span>
            {!embedded && <button
              type="button"
              onClick={() => runSingleDecision()}
              disabled={isThinking || !hasApiKey}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:text-white disabled:opacity-40 transition"
            >
              <Zap className="h-3 w-3 text-amber-400" />
              单步思考
            </button>}
          </div>

          <div className="h-[260px] sm:h-[420px] overflow-y-auto px-4 pb-4 space-y-2.5">
            {logs.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center px-4 text-slate-500">
                <ShieldAlert className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-xs font-medium text-slate-400">
                  暂无 AI 决策记录
                </p>
                <p className="text-[11px] mt-1 leading-relaxed">
                  {embedded
                    ? game.decisionHint
                    : `启动后，系统每次决策结束后等待 ${(config.decisionIntervalMs / 1000).toFixed(1)} 秒，再请求下一次决策。`}
                </p>
              </div>
            ) : (
              logs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/80 p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-500/15 border border-sky-400/30 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                      {entry.actionName}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5" />
                        {entry.latencyMs}ms
                      </span>
                      <span>{entry.tokens}t</span>
                      <span>{entry.time}</span>
                    </div>
                  </div>

                  <p className="text-slate-200 leading-relaxed">
                    {entry.reasoning}
                  </p>

                  <div
                    className={`flex items-start gap-1.5 text-[11px] ${
                      entry.ok ? "text-emerald-300" : "text-amber-300"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{entry.resultText}</span>
                  </div>

                  <details className="pt-1">
                    <summary className="cursor-pointer text-[10px] text-slate-500 hover:text-slate-300 select-none">
                      查看 LLM 原始 JSON 指令
                    </summary>
                    <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-950 p-2 font-mono text-[10px] text-slate-400">
                      {entry.rawJson}
                    </pre>
                  </details>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
