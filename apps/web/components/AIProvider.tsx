"use client";

import { useTranslation } from "@/components/Language";
import React, { createContext, useContext, useEffect, useState } from "react";
import {
  DEFAULT_CONFIG,
  AIConfig,
  STRATEGY_LABELS,
  StrategyPreset,
  loadConfig,
  saveConfig,
  testConnection,
} from "@/lib/ai";
import { accountIssue } from "@/lib/platforms";
import { ModelFields } from "./ModelFields";
import { CheckCircle2, Cpu, KeyRound, Loader2, Server, Sparkles, X, AlertCircle } from "lucide-react";

interface AIContextValue {
  config: AIConfig;
  updateConfig: (patch: Partial<AIConfig>) => void;
  activeModel: string;
  hasApiKey: boolean;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
}

const AIContext = createContext<AIContextValue | null>(null);

export function useAI(): AIContextValue {
  const ctx = useContext(AIContext);
  if (!ctx) {
    throw new Error("useAI must be used inside AIProvider");
  }
  return ctx;
}

export function AIProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AIConfig>(DEFAULT_CONFIG);
  const [hydrated, setHydrated] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    setConfig(loadConfig());
    setHydrated(true);
  }, []);

  const updateConfig = (patch: Partial<AIConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveConfig(next);
      return next;
    });
  };

  const activeModel = config.model.trim();
  const hasApiKey = hydrated && !accountIssue(config);

  return (
    <AIContext.Provider
      value={{
        config,
        updateConfig,
        activeModel,
        hasApiKey,
        isSettingsOpen,
        setIsSettingsOpen,
      }}
    >
      {children}
      {isSettingsOpen && (
        <AISettingsModal config={config} updateConfig={updateConfig} onClose={() => setIsSettingsOpen(false)} />
      )}
    </AIContext.Provider>
  );
}

function AISettingsModal({
  config: saved,
  updateConfig: apply,
  onClose,
}: {
  config: AIConfig;
  updateConfig: (patch: Partial<AIConfig>) => void;
  onClose: () => void;
}) {
  const t = useTranslation();
  const [config, setConfig] = useState(saved);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const pending = React.useRef<AbortController>();
  useEffect(() => () => pending.current?.abort(), []);
  const updateConfig = (patch: Partial<AIConfig>) => {
    pending.current?.abort();
    setTestResult(null);
    setTesting(false);
    setConfig((prev) => ({ ...prev, ...patch, ...(patch.provider ? { useServerProxy: false } : {}) }));
  };
  const handleTest = async () => {
    const task = new AbortController();
    pending.current = task;
    const timeout = setTimeout(() => {
      if (!task.signal.aborted) {
        task.abort();
        setTestResult({ ok: false, message: "连接超时" });
      }
    }, 30000);
    setTesting(true);
    setTestResult(null);
    try {
      const message = await testConnection(config, task.signal);
      if (!task.signal.aborted) setTestResult({ ok: true, message });
    } catch (e) {
      if (pending.current === task && !task.signal.aborted)
        setTestResult({ ok: false, message: e instanceof Error ? e.message : "测试失败" });
    } finally {
      clearTimeout(timeout);
      if (pending.current === task) setTesting(false);
    }
  };
  const invalid = accountIssue(config);
  const save = () => {
    if (invalid && config.apiKey.trim()) {
      setTestResult({ ok: false, message: invalid });
      return;
    }
    apply({ ...config, apiKey: config.apiKey.trim(), model: config.model.trim() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("AI 模型设置")}
        className="relative max-h-[94dvh] flex flex-col w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0d1426] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-6 sm:py-4 bg-gradient-to-r from-sky-500/10 via-purple-500/10 to-transparent">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{t("AI 模型设置")}</h2>
              <p className="text-xs text-slate-400">{t("单人配置保存在此浏览器。切换平台需重新填写密钥。")}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label={t("关闭")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 overflow-y-auto px-4 py-5 sm:px-6 space-y-5">
          <ModelFields account={config} onChange={updateConfig} proxy={config.useServerProxy} />
          {invalid && config.apiKey.trim() && <p className="text-xs text-amber-300">{t(invalid)}</p>}
          <p className="text-xs leading-5 text-slate-400">
            {t("模型目录来自 Models.dev，实际权限以平台为准。测试连接会发送一次简短请求，可能计费。")}
          </p>
          <details>
            <summary className="cursor-pointer text-sm font-medium text-sky-300">{t("游戏策略、视觉与代理")}</summary>
            <div className="mt-3 space-y-3">
              {/* Decision Interval & Strategy */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-300">{t("AI 决策频率")}</span>
                    <span className="font-mono text-xs text-sky-400">
                      {(config.decisionIntervalMs / 1000).toFixed(1)} {t("秒 / 次")}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1200}
                    max={6000}
                    step={200}
                    value={config.decisionIntervalMs}
                    onChange={(e) => updateConfig({ decisionIntervalMs: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    {t("仅用于定时决策。荒原哨站和逐回合游戏会按游戏进度调用模型。")}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
                  <span className="block text-xs font-medium text-slate-300 mb-2">{t("AI 战术人格")}</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(STRATEGY_LABELS) as StrategyPreset[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updateConfig({ strategy: key })}
                        className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                          config.strategy === key
                            ? "bg-purple-500/25 border border-purple-400/50 text-purple-200"
                            : "bg-slate-800/80 border border-transparent text-slate-400 hover:text-white"
                        }`}
                      >
                        {t(STRATEGY_LABELS[key].name)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Advanced toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 cursor-pointer hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={config.visionEnabled}
                    onChange={(e) => updateConfig({ visionEnabled: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded accent-sky-400"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      {t("启用多模态视觉截图")}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t("同时把游戏画布截图发给支持视觉的 LLM（消耗稍多 Token）")}
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 cursor-pointer hover:border-slate-700">
                  <input
                    type="checkbox"
                    disabled={config.provider === "custom"}
                    checked={config.useServerProxy}
                    onChange={(e) => updateConfig({ useServerProxy: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded accent-sky-400"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                      <Server className="h-3.5 w-3.5 text-emerald-400" />
                      {t("通过本站代理转发请求")}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t(config.provider === "custom"
                        ? "自定义地址仅支持浏览器直连"
                        : "启用后密钥会经由本站转发给所选平台。")}
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </details>
          {config.provider === "openrouter" && !config.useServerProxy && (
            <p className="text-xs text-slate-400">{t("OpenRouter 直连失败时会经本站代理转发密钥和请求。")}</p>
          )}
        </div>
        <div className="shrink-0">
          {/* Test result */}
          {testResult && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                testResult.ok
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-300"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span className="max-h-24 overflow-y-auto break-all">{t(testResult.message)}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/60 px-3 py-3 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || !!invalid}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition"
          >
            {testing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
            )}
            {t("测试连接")}
          </button>

          <button
            type="button"
            onClick={save}
            className="rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-sky-500/25 hover:brightness-110 transition"
          >
            {t("保存并返回")}
          </button>
        </div>
      </div>
    </div>
  );
}
