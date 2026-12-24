"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  DEFAULT_OPENROUTER_CONFIG,
  LiveOpenRouterModel,
  OPENROUTER_MODELS,
  OpenRouterConfig,
  STRATEGY_LABELS,
  StrategyPreset,
  fetchLiveOpenRouterModels,
  getActiveModel,
  loadOpenRouterConfig,
  saveOpenRouterConfig,
  testOpenRouterConnection,
} from "@/lib/openrouter";
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  X,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface OpenRouterContextValue {
  config: OpenRouterConfig;
  updateConfig: (patch: Partial<OpenRouterConfig>) => void;
  activeModel: string;
  hasApiKey: boolean;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
}

const OpenRouterContext = createContext<OpenRouterContextValue | null>(null);

export function useOpenRouter(): OpenRouterContextValue {
  const ctx = useContext(OpenRouterContext);
  if (!ctx) {
    throw new Error("useOpenRouter must be used inside OpenRouterProvider");
  }
  return ctx;
}

export function OpenRouterProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [config, setConfig] = useState<OpenRouterConfig>(
    DEFAULT_OPENROUTER_CONFIG
  );
  const [hydrated, setHydrated] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    setConfig(loadOpenRouterConfig());
    setHydrated(true);
  }, []);

  const updateConfig = (patch: Partial<OpenRouterConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveOpenRouterConfig(next);
      return next;
    });
  };

  const activeModel = getActiveModel(config);
  const hasApiKey = hydrated && config.apiKey.trim().length > 8;

  return (
    <OpenRouterContext.Provider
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
        <OpenRouterSettingsModal
          config={config}
          updateConfig={updateConfig}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </OpenRouterContext.Provider>
  );
}

function OpenRouterSettingsModal({
  config,
  updateConfig,
  onClose,
}: {
  config: OpenRouterConfig;
  updateConfig: (patch: Partial<OpenRouterConfig>) => void;
  onClose: () => void;
}) {
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [liveModels, setLiveModels] = useState<LiveOpenRouterModel[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelSearch, setModelSearch] = useState("");

  const activeModel = getActiveModel(config);

  const handleLoadLiveModels = async () => {
    setLoadingModels(true);
    try {
      const list = await fetchLiveOpenRouterModels();
      setLiveModels(list);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "拉取模型列表失败",
      });
    } finally {
      setLoadingModels(false);
    }
  };

  const filteredLiveModels =
    modelSearch.trim().length > 0
      ? liveModels
          .filter(
            (m) =>
              m.id.toLowerCase().includes(modelSearch.toLowerCase()) ||
              m.name.toLowerCase().includes(modelSearch.toLowerCase())
          )
          .slice(0, 12)
      : liveModels.slice(0, 10);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testOpenRouterConnection(
      config.apiKey,
      activeModel,
      config.useServerProxy
    );
    setTestResult({ ok: res.ok, message: res.message });
    setTesting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0d1426] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-gradient-to-r from-sky-500/10 via-purple-500/10 to-transparent">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                OpenRouter AI 引擎配置
              </h2>
              <p className="text-xs text-slate-400">
                API Key 仅存储在你的浏览器本地（localStorage），绝不上传保存
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] overflow-y-auto p-6 space-y-5">
          {/* API Key */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-medium text-slate-200">
                OpenRouter API Key
              </label>
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
              >
                获取 API Key <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={config.apiKey}
                onChange={(e) => {
                  updateConfig({ apiKey: e.target.value });
                  setTestResult(null);
                }}
                placeholder="sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 pr-11 font-mono text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Model Selection */}
          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">
              选择 OpenRouter 模型
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {OPENROUTER_MODELS.map((m) => {
                const selected =
                  config.customModel.trim() === "" && config.model === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      updateConfig({ model: m.id, customModel: "" })
                    }
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-sky-400 bg-sky-500/15 text-white"
                        : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{m.label}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-sky-300">
                        {m.speedTag}
                      </span>
                    </div>
                    <span className="mt-1 font-mono text-[11px] text-slate-400 truncate w-full">
                      {m.id}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs text-slate-400">
                  或者输入任意自定义 OpenRouter 模型 ID（或在线搜索全站可用模型）
                </label>
                <button
                  type="button"
                  onClick={handleLoadLiveModels}
                  disabled={loadingModels}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-700 disabled:opacity-50 transition"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${loadingModels ? "animate-spin" : ""}`}
                  />
                  {liveModels.length > 0
                    ? `已加载 ${liveModels.length} 个实时模型`
                    : "拉取 OpenRouter 实时模型"}
                </button>
              </div>
              <input
                type="text"
                value={config.customModel}
                onChange={(e) => {
                  updateConfig({ customModel: e.target.value });
                  setTestResult(null);
                }}
                placeholder="例如：google/gemini-3.8-flash 或 deepseek/deepseek-v4.1-flash-1214"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />

              {liveModels.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                    <input
                      type="text"
                      value={modelSearch}
                      onChange={(e) => setModelSearch(e.target.value)}
                      placeholder="搜索实时模型（如 flash / deepseek / free / claude / gpt）"
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {filteredLiveModels.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => {
                          updateConfig({ customModel: lm.id });
                          setTestResult(null);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-800/80 transition"
                      >
                        <span className="font-mono text-slate-200 truncate">
                          {lm.id}
                        </span>
                        <span className="ml-2 shrink-0 flex items-center gap-1">
                          {lm.isFree && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              FREE
                            </span>
                          )}
                          {lm.supportsVision && (
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                              视觉
                            </span>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Decision Interval & Strategy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-300">
                  AI 决策频率
                </span>
                <span className="font-mono text-xs text-sky-400">
                  {(config.decisionIntervalMs / 1000).toFixed(1)} 秒 / 次
                </span>
              </div>
              <input
                type="range"
                min={1200}
                max={6000}
                step={200}
                value={config.decisionIntervalMs}
                onChange={(e) =>
                  updateConfig({ decisionIntervalMs: Number(e.target.value) })
                }
                className="w-full accent-sky-400"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                仅用于定时决策。荒原哨站和逐回合游戏会按游戏进度调用模型。
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <span className="block text-xs font-medium text-slate-300 mb-2">
                AI 战术人格
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(STRATEGY_LABELS) as StrategyPreset[]).map(
                  (key) => (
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
                      {STRATEGY_LABELS[key].name}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Advanced toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 cursor-pointer hover:border-slate-700">
              <input
                type="checkbox"
                checked={config.visionEnabled}
                onChange={(e) =>
                  updateConfig({ visionEnabled: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded accent-sky-400"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  启用多模态视觉截图
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  同时把游戏画布截图发给支持视觉的 LLM（消耗稍多 Token）
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 cursor-pointer hover:border-slate-700">
              <input
                type="checkbox"
                checked={config.useServerProxy}
                onChange={(e) =>
                  updateConfig({ useServerProxy: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded accent-sky-400"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <Server className="h-3.5 w-3.5 text-emerald-400" />
                  通过本站代理转发请求
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  默认浏览器直连 OpenRouter；如遇网络跨域可开启代理
                </p>
              </div>
            </label>
          </div>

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
              <span>{testResult.message}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/60 px-6 py-4">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || !config.apiKey.trim()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition"
          >
            {testing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
            )}
            测试 OpenRouter 连接
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-sky-500/25 hover:brightness-110 transition"
          >
            保存并返回
          </button>
        </div>
      </div>
    </div>
  );
}
