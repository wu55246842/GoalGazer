import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/translate";
import { GamePreview, T } from "@/components/Language";

import React from "react";

import { categoryIcons } from "@/components/category-icons";
import { SiteLink as Link } from "@/components/Language";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategoryBySlug, getGamesByCategory } from "@/lib/catalog";
import { ArrowLeft, Bot, ChevronRight, ExternalLink, Play, Sparkles } from "lucide-react";

import { categoryPages, pageAt } from "@/lib/discovery";
import { PageSchema } from "@/components/PageSchema";
export function generateMetadata({ params }: { params: { lang?: Locale; slug: string } }) {
  const page = categoryPages.find((p) => p.path === "/category/" + params.slug);
  if (!page) notFound();
  return pageMetadata(page, params.lang);
}

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ slug: c.slug }));
}

export default function CategoryPage({ params }: { params: { lang?: Locale; slug: string } }) {
  const category = getCategoryBySlug(params.slug);
  if (!category) {
    notFound();
  }

  const games = getGamesByCategory(category.slug);
  const CategoryIcon = categoryIcons[category.slug];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <PageSchema page={pageAt("/category/" + category.slug)} />
      {/* Breadcrumb & Category Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 font-medium text-slate-300 hover:border-sky-400/50 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <T value={"返回选择类型"} />
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
          <span className="font-semibold text-white">
            <T value={category.name} />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => {
            const active = c.slug === category.slug;
            const Icon = categoryIcons[c.slug];
            return (
              <Link
                key={c.slug}
                href={`/category/${c.slug}`}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2 sm:px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-sky-400/50 bg-sky-500/15 text-sky-300"
                    : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <T value={c.name} />
              </Link>
            );
          })}
        </div>
      </div>

      {/* Category Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-[#0d1426] p-6 sm:p-8 mb-10">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
          style={{
            background: `linear-gradient(90deg, ${category.accentFrom}, ${category.accentTo})`,
          }}
        />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-slate-300 mb-3">
              <CategoryIcon className="h-3.5 w-3.5" style={{ color: category.accentFrom }} />
              {category.enName} · {games.length} <T value={"款收录作品"} />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-black text-white">
              <T value={category.name} />
            </h1>
            <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
              <T value={category.description} />
            </p>
          </div>

          <div className="flex flex-wrap gap-2 md:max-w-xs md:justify-end">
            {category.aiFocus.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-sky-300"
              >
                <Sparkles className="h-3 w-3" />
                <T value={tag} />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Games Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 ${games.length > 2 ? "lg:grid-cols-3" : ""} gap-6`}>
        {games.map((game, index) => (
          <div
            key={game.id}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0d1426]/95 transition duration-300 hover:-translate-y-1 hover:border-sky-400/50 hover:shadow-2xl hover:shadow-sky-500/10"
          >
            {(game.engine === "turn-based" || game.frameHeight) && (
              <GamePreview id={game.id} name={game.cnName} extension={game.frameHeight ? "jpg" : "webp"} />
            )}
            {/* Visual Header Artwork */}
            <div
              className={`relative p-5 flex flex-col justify-between overflow-hidden ${game.engine === "turn-based" || game.frameHeight ? "gap-3" : "h-36"}`}
              style={{
                background: `linear-gradient(135deg, ${game.accentHex}30 0%, #091021 65%, ${game.secondaryHex}28 100%)`,
              }}
            >
              {/* Decorative grid lines */}
              <div className="pointer-events-none absolute inset-0 opacity-20 grid-bg" />

              <div className="relative flex items-center justify-between">
                <span className="rounded-lg bg-slate-950/75 border border-white/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-200">
                  #{String(index + 1).padStart(2, "0")}
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold border"
                  style={{
                    color: game.accentHex,
                    borderColor: `${game.accentHex}55`,
                    backgroundColor: `${game.accentHex}1a`,
                  }}
                >
                  <T value={"难度 ·"} /> <T value={game.difficulty} />
                </span>
              </div>

              <div className="relative">
                <div className="text-[11px] font-mono text-slate-300/90">
                  <T value={category.name} />
                </div>
                <h2 className="font-display text-xl font-extrabold text-white mt-0.5 group-hover:text-sky-300 transition">
                  <T value={game.cnName} />
                </h2>
              </div>
            </div>

            {/* Card Body */}
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-sky-300/90 mb-2">
                  <T value={game.tagline} />
                </p>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">
                  <T value={game.description} />
                </p>

                {/* Features */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {game.features.map((feat) => (
                    <span
                      key={feat}
                      className="rounded-lg border border-slate-800 bg-slate-900/90 px-2 py-1 text-[11px] text-slate-300"
                    >
                      <T value={feat} />
                    </span>
                  ))}
                </div>

                {/* AI Command Chips */}
                <div className="mb-4 rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    <Bot className="h-3 w-3 text-purple-400" />
                    <T value={"LLM 可执行指令集"} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {game.aiCapabilities.map((cap) => (
                      <code
                        key={cap}
                        className="rounded bg-purple-500/10 border border-purple-400/20 px-1.5 py-0.5 font-mono text-[10px] text-purple-300"
                      >
                        <T value={cap} />
                      </code>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="space-y-3 pt-2 border-t border-slate-800/80">
                <a
                  href={game.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between text-[11px] text-slate-400 hover:text-sky-300 transition"
                >
                  <span className="truncate font-mono">
                    <T
                      value={
                        game.engine === "turn-based"
                          ? "本站原创"
                          : game.engine === "original"
                            ? "原版项目"
                            : "灵感项目"
                      }
                    />{" "}
                    · {game.sourceRepo}
                  </span>
                  <ExternalLink className="h-3 w-3 shrink-0 ml-2" />
                </a>

                <Link
                  href={`/play/${game.id}`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:brightness-110 transition"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <T value={"进入 AI 自动游玩"} />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
