import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/translate";
import { T } from "@/components/Language";
import React from "react";
import { categoryIcons } from "@/components/category-icons";
import { SiteLink as Link } from "@/components/Language";
import Image from "next/image";
import { CATEGORIES, GAMES, getGamesByCategory } from "@/lib/catalog";
import { games as duels } from "@/lib/duel-catalog";
import { HomeSettings } from "@/components/HomeSettings";
import { home } from "@/lib/discovery";
import { PageSchema } from "@/components/PageSchema";

import { ArrowRight, Bot, Cpu, KeyRound, Play, Sparkles, Swords, Terminal, Zap } from "lucide-react";

export function generateMetadata({ params }: { params: { lang?: Locale } }) {
  return pageMetadata(home, params.lang);
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
      <PageSchema page={home} />
      {/* Hero Header */}
      <section className="text-center max-w-3xl mx-auto mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-4 py-1.5 text-xs font-semibold text-sky-300 mb-5">
          <Sparkles className="h-3.5 w-3.5" />
          <span>
            <T value={"多平台大模型驱动 · 100% AI 自动游玩"} />
          </span>
        </div>

        <h1 className="font-display text-[clamp(1.5rem,7.45vw,2.25rem)] sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.12]">
          GoalGazer AI Arcade
          <span className="block bg-gradient-to-r from-sky-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent mt-1">
            <T value={"让大模型自动玩游戏"} />
          </span>
        </h1>

        <p className="mt-5 text-sm sm:text-base text-slate-400 leading-relaxed">
          <T value={home.description} />
        </p>

        <HomeSettings />
      </section>

      <Link
        href="/battle"
        className="group mb-3 flex items-center gap-4 rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-cyan-500/10 via-indigo-500/15 to-pink-500/10 p-5 transition hover:border-cyan-300/65 sm:px-7"
      >
        <Swords className="h-8 w-8 shrink-0 text-cyan-300" />
        <div className="flex-1">
          <h2 className="text-lg font-bold text-white">
            <T value={"双人 AI 对战"} /> <span className="ml-2 font-mono text-sm text-pink-300">1 V 1</span>
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            <T value={"从格斗、卡牌到即时战略，双方模型独立决策，各自使用自己的密钥。"} />
          </p>
        </div>
        <ArrowRight className="text-cyan-300 transition group-hover:translate-x-1" />
      </Link>

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        {(["apex", "corsair", "frontline", "strike"] as const).map((id) => (
          <Link
            key={id}
            href={`/battle/${id}`}
            className="group overflow-hidden rounded-xl border border-slate-800 bg-[#0d1426] transition hover:-translate-y-1 hover:border-sky-400/60"
          >
            <Image
              src={`/previews/${id}.jpg`}
              alt=""
              unoptimized
              width={1200}
              height={700}
              className="w-full"
            />
            <div className="flex items-center justify-between gap-1 p-3 sm:px-5 sm:py-4">
              <div className="flex flex-col sm:gap-1">
                <span className="text-sm font-bold text-white sm:text-lg">
                  <T value={duels[id].name} />
                </span>
                <span
                  className={`text-xs sm:text-sm ${id === "frontline" || id === "apex" ? "text-cyan-300" : "text-pink-300"}`}
                >
                  <T value={duels[id].genre} />
                </span>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 sm:h-5 sm:w-5" />
            </div>
          </Link>
        ))}
      </div>

      <section aria-labelledby="latest" className="mb-10">
        <h2 id="latest" className="mb-4 flex items-center gap-2.5 text-xl font-bold text-white">
          <Sparkles className="h-5 w-5 text-amber-300" />
          <T value={"最近上架"} />
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {[
            ...(["ronin", "archipelago", "oracle"] as const).map((id) => ({
              id,
              href: "/battle/" + id,
              name: duels[id].name,
              ext: "jpg",
              label: duels[id].genre,
            })),
            ...["quarry", "railjump"].map((id) => {
              const game = GAMES.find((g) => g.id === id)!;
              return {
                id,
                href: "/play/" + id,
                name: game.cnName,
                ext: "webp",
                label: CATEGORIES.find((c) => c.slug === game.category)!.name,
              };
            }),
          ].map((game) => (
            <Link
              key={game.id}
              href={game.href}
              className="group overflow-hidden rounded-xl border border-slate-800 bg-[#0d1426] transition hover:-translate-y-1 hover:border-sky-400/60"
            >
              <Image
                src={`/previews/${game.id}.${game.ext}`}
                alt=""
                unoptimized
                width={1260}
                height={819}
                className="aspect-[12/7] w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <span className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-white sm:py-3 sm:text-sm">
                <Play className="hidden h-3.5 w-3.5 sm:block" style={{ color: "#65e8ff" }} />
                <span className="flex flex-col gap-0.5">
                  <T value={game.name} />
                  <span className="text-xs text-sky-300 font-normal">
                    <T value={game.label} />
                  </span>
                </span>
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
              <T value={"选择游玩类型"} />
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              <T value={"点击下方任意游戏类型，查看该分类下收录的全部游戏"} />
            </p>
          </div>
          <span className="rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs font-mono text-slate-400">
            <T value={"单人区共"} /> {CATEGORIES.length} <T value={"大类型 ·"} /> {GAMES.length}{" "}
            <T value={"款游戏"} />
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
                        {catGames.length} <T value={"款游戏可玩"} />
                      </span>
                    </div>
                  </div>

                  {/* Titles */}
                  <div className="mb-3">
                    <div className="text-xs font-mono uppercase tracking-widest text-slate-400">
                      {String(CATEGORIES.indexOf(cat) + 1).padStart(2, "0")} /{" "}
                      {String(CATEGORIES.length).padStart(2, "0")}
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5 group-hover:text-sky-300 transition">
                      <T value={cat.name} />
                    </h3>
                    <p className="text-xs font-medium text-sky-300/90 mt-1">
                      <T value={cat.tagline} />
                    </p>
                  </div>

                  <p className="text-sm text-slate-400 leading-relaxed mb-6">
                    <T value={cat.description} />
                  </p>

                  {/* Preview of games inside this category */}
                  <div className="mb-6">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                      <T value={"本类型包含游戏"} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {catGames.map((g) => (
                        <span
                          key={g.id}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200"
                        >
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: g.accentHex }} />
                          <T value={g.cnName} />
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
                        AI · <T value={f} />
                      </span>
                    ))}
                  </div>
                </div>

                {/* CTA Footer */}
                <div className="flex items-center justify-between border-t border-slate-800/80 pt-5 mt-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-white group-hover:text-sky-300 transition">
                    <Play className="h-4 w-4 fill-current" />
                    <T value={"查看全部"} /> {catGames.length} <T value={"款游戏"} />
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

      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-semibold text-sky-300">
        <Link href="/guide">
          <T value={"新手指南与常见问题 →"} />
        </Link>
        <Link href="/models">
          <T value={"支持哪些模型平台？ →"} />
        </Link>
      </div>
      {/* How AI Autonomous Play Works */}
      <section className="rounded-3xl border border-slate-800/80 bg-[#0b1122]/90 p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-white mb-5 flex items-center gap-2">
          <Bot className="h-5 w-5 text-purple-400" />
          <T value={"AI 自动游玩流程"} />
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 mb-3">
              <KeyRound className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              <T value={"1. 配置平台、模型和密钥"} />
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              <T
                value={
                  "可选 OpenAI、Claude、Gemini、DeepSeek、通义千问、OpenRouter 等平台，也可以填写自己的兼容接口地址。"
                }
              />
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400 mb-3">
              <Cpu className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              <T value={"2. 实时态势感知 + 多模态可选"} />
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              <T value={"游戏把敌军位置、库存、天气或手牌等当前信息发送给模型，也可以附上游戏截图。"} />
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 mb-3">
              <Terminal className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">
              <T value={"3. 查看 AI 决策与执行结果"} />
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              <T
                value={
                  "控制台记录每次决策的理由、执行结果、延迟和 Token 用量。荒原哨站仅在升级选卡时请求模型。"
                }
              />
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
