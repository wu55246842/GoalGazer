"use client";

import React from "react";
import { categoryIcons } from "@/components/category-icons";
import Link from "next/link";
import Image from "next/image";
import { CATEGORIES, GAMES, getGamesByCategory } from "@/lib/catalog";
import { useOpenRouter } from "@/components/OpenRouterProvider";
import {
  ArrowRight,
  Bot,
  Cpu,
  KeyRound,
  Play,
  Sparkles,
  Swords,
  Terminal,
  Zap,
} from "lucide-react";

export default function HomePage() {
  const { hasApiKey, activeModel, setIsSettingsOpen } = useOpenRouter();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
      {/* Hero Header */}
      <section className="text-center max-w-3xl mx-auto mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-4 py-1.5 text-xs font-semibold text-sky-300 mb-5">
          <Sparkles className="h-3.5 w-3.5" />
          <span>OpenRouter LLM 驱动 · 100% AI 自动游玩</span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.12]">
          选择游戏类型
          <span className="block bg-gradient-to-r from-sky-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent mt-1">
            让 AI 大模型替你通关
          </span>
        </h1>

        <p className="mt-5 text-sm sm:text-base text-slate-400 leading-relaxed">
          无需手动键鼠操作。挑选你感兴趣的游戏类型与具体作品，填入你的{" "}
          <span className="text-sky-300 font-medium">OpenRouter API Key</span>{" "}
          并选择模型，观看 AI 分析战局、下达指令，由游戏引擎实时执行。
        </p>

        {/* Quick OpenRouter Status Bar */}
        <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 px-4 py-3 backdrop-blur">
          {hasApiKey ? (
            <>
              <span className="inline-flex min-w-0 flex-wrap justify-center items-center gap-2 text-xs text-emerald-300 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                OpenRouter 已就绪
                <code className="max-w-full break-all rounded bg-slate-800 px-2 py-0.5 font-mono text-sky-300">
                  {activeModel}
                </code>
              </span>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
              >
                切换模型 / 修改配置
              </button>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-2 text-xs text-amber-200">
                <KeyRound className="h-4 w-4 text-amber-400" />
                尚未配置 OpenRouter API Key（进入游戏前或游戏内均可配置）
              </span>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-md shadow-sky-500/20 hover:brightness-110 transition"
              >
                立即配置 API Key
              </button>
            </>
          )}
        </div>
      </section>

      <Link href="/battle" className="group mb-8 flex items-center gap-4 rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-cyan-500/10 via-indigo-500/15 to-pink-500/10 p-5 transition hover:border-cyan-300/65 sm:px-7">
        <Swords className="h-8 w-8 shrink-0 text-cyan-300" />
        <div className="flex-1">
          <h2 className="text-lg font-bold text-white">双人 AI 对战 <span className="ml-2 font-mono text-sm text-pink-300">1 V 1</span></h2>
          <p className="mt-1 text-sm text-slate-300">泡泡竞技场、星舰交火、气垫球、光轨对决 · 同屏或邀请好友，双方各用自己的密钥</p>
        </div>
        <ArrowRight className="text-cyan-300 transition group-hover:translate-x-1" />
      </Link>

      <section aria-labelledby="latest" className="mb-10">
        <h2 id="latest" className="mb-4 flex items-center gap-2.5 text-xl font-bold text-white">
          <Sparkles className="h-5 w-5 text-amber-300" />最近上架
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {GAMES.filter(game => game.frameHeight).slice(-5).map(game => (
            <Link key={game.id} href={`/play/${game.id}`}
              className="group overflow-hidden rounded-xl border border-slate-800 bg-[#0d1426] transition hover:-translate-y-1 hover:border-sky-400/60">
              <Image src={`/previews/${game.id}.jpg`} alt="" unoptimized width={1260} height={819}
                className="w-full" />
              <span className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-white sm:py-3 sm:text-sm">
                <Play className="hidden h-3.5 w-3.5 sm:block" style={{color: game.accentHex}} />
                {game.cnName}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Main Category Selection Cards */}
      <section className="mb-14">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Zap className="h-5 w-5 text-sky-400" />
              选择游玩类型
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              点击下方任意游戏类型，查看该分类下收录的全部游戏
            </p>
          </div>
          <span className="rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs font-mono text-slate-400">
            单人区共 {CATEGORIES.length} 大类型 · {GAMES.length} 款游戏
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {CATEGORIES.map((cat) => {
            const catGames = getGamesByCategory(cat.slug);
            const Icon = categoryIcons[cat.slug];

            return (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-800/90 bg-[#0d1426]/90 p-5 sm:p-6 transition duration-300 hover:-translate-y-1 hover:border-sky-400/50 hover:shadow-2xl hover:shadow-sky-500/10"
              >
                {/* Decorative top gradient banner */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
                  style={{
                    background: `linear-gradient(90deg, ${cat.accentFrom}, ${cat.accentTo})`,
                  }}
                />
                <div
                  className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-15 blur-3xl transition duration-500 group-hover:opacity-30"
                  style={{ background: cat.accentFrom }}
                />

                <div>
                  {/* Icon & Count Row */}
                  <div className="flex items-start justify-between gap-4 mb-6">
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 shadow-lg"
                      style={{
                        background: `linear-gradient(135deg, ${cat.accentFrom}33, ${cat.accentTo}33)`,
                      }}
                    >
                      <Icon className="h-7 w-7" style={{ color: cat.accentFrom }} />
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${cat.badgeColor}`}
                      >
                        {catGames.length} 款游戏可玩
                      </span>
                    </div>
                  </div>

                  {/* Titles */}
                  <div className="mb-3">
                    <div className="text-xs font-mono uppercase tracking-widest text-slate-400">
                      {cat.enName}
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5 group-hover:text-sky-300 transition">
                      {cat.name}
                    </h3>
                    <p className="text-xs font-medium text-sky-300/90 mt-1">
                      {cat.tagline}
                    </p>
                  </div>

                  <p className="text-sm text-slate-400 leading-relaxed mb-6">
                    {cat.description}
                  </p>

                  {/* Preview of games inside this category */}
                  <div className="mb-6">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                      本类型包含游戏
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {catGames.map((g) => (
                        <span
                          key={g.id}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: g.accentHex }}
                          />
                          {g.cnName}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* AI Decision dimensions */}
                  <div className="flex flex-wrap gap-2 mb-6">
                    {cat.aiFocus.map((f) => (
                      <span
                        key={f}
                        className="rounded-lg bg-slate-800/70 px-2.5 py-1 text-[11px] text-slate-300"
                      >
                        AI · {f}
                      </span>
                    ))}
                  </div>
                </div>

                {/* CTA Footer */}
                <div className="flex items-center justify-between border-t border-slate-800/80 pt-5 mt-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-white group-hover:text-sky-300 transition">
                    <Play className="h-4 w-4 fill-current" />
                    查看全部 {catGames.length} 款游戏
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 bg-slate-800/80 text-slate-300 group-hover:border-sky-400 group-hover:bg-sky-500 group-hover:text-white transition">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How AI Autonomous Play Works */}
      <section className="rounded-3xl border border-slate-800/80 bg-[#0b1122]/90 p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-white mb-5 flex items-center gap-2">
          <Bot className="h-5 w-5 text-purple-400" />
          OpenRouter AI 自动游玩流程
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 mb-3">
              <KeyRound className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              1. 填入 OpenRouter Key
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              支持 Gemini 3.8 Flash、DeepSeek V4.1 Flash、GPT-6 Luna、Claude Haiku 5.5、Qwen4 及 OpenRouter 全部实时模型，密钥仅存在本地浏览器。
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400 mb-3">
              <Cpu className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              2. 实时态势感知 + 多模态可选
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              游戏把敌军位置、库存、天气或手牌等当前信息发送给模型，也可以附上游戏截图。
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 mb-3">
              <Terminal className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              3. 查看 AI 决策与执行结果
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              控制台记录每次决策的理由、执行结果、延迟和 Token 用量。荒原哨站仅在升级选卡时请求模型。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
