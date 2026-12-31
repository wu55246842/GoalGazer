"use client";

import { useTranslation } from "@/components/Language";
import { KeyRound } from "lucide-react";
import { presets } from "@/lib/platforms";
import { useAI } from "@/components/AIProvider";

export function HomeSettings() {
  const t = useTranslation();
  const { config, hasApiKey, activeModel, setIsSettingsOpen } = useAI();
  return (
    <div
      data-nosnippet=""
      className="mt-7 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 px-4 py-3 backdrop-blur"
    >
      {hasApiKey ? (
        <>
          <span className="inline-flex min-w-0 flex-wrap justify-center items-center gap-2 text-xs text-emerald-300 font-medium">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
            {t(presets[config.provider].name)} {t("已配置")}
            <code className="max-w-full break-all rounded bg-slate-800 px-2 py-0.5 font-mono text-sky-300">
              {activeModel}
            </code>
          </span>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
          >
            {t("切换模型 / 修改配置")}
          </button>
        </>
      ) : (
        <>
          <span className="inline-flex items-center gap-2 text-xs text-amber-200">
            <KeyRound className="h-4 w-4 text-amber-400" />
            {t("尚未配置 API Key（进入游戏前或游戏内均可配置）")}
          </span>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-md shadow-sky-500/20 hover:brightness-110 transition"
          >
            {t("立即配置 API Key")}
          </button>
        </>
      )}
    </div>
  );
}
