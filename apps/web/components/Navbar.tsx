"use client";

import { LanguagePicker, useTranslation } from "@/components/Language";
import React from "react";
import { SiteLink as Link } from "@/components/Language";
import {basePath} from "@/lib/locale-path";
import { usePathname } from "next/navigation";
import { useAI } from "@/components/AIProvider";
import { Bot, KeyRound, LayoutGrid, Settings2 } from "lucide-react";
import { CATEGORIES } from "@/lib/catalog";
import { categoryIcons } from "./category-icons";

export function Navbar() {
  const t = useTranslation();
  const pathname = basePath(usePathname());
  const { hasApiKey, activeModel, setIsSettingsOpen } = useAI();

  const menu = React.useRef<HTMLDetailsElement>(null);
  React.useEffect(() => {
    const close = (e: Event) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, []);
  const links = CATEGORIES.map(({ slug, name, accentFrom }) => {
    const Icon = categoryIcons[slug];
    const href = "/category/" + slug;
    return (
      <Link
        key={slug}
        href={href}
        aria-current={pathname === href ? "page" : undefined}
        onClick={() => {
          if (menu.current) menu.current.open = false;
        }}
        className="inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 aria-[current=page]:bg-sky-500/20"
      >
        <Icon className="h-4 w-4" style={{ color: accentFrom }} />
        {t(name)}
      </Link>
    );
  });

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070b14]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1540px] items-center justify-between gap-2 px-2 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" aria-label={t("AI Arcade 首页")} className="flex items-center sm:gap-3 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-purple-600 text-white shadow-lg shadow-sky-500/20 group-hover:scale-105 transition">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="hidden min-[560px]:inline font-display text-base font-extrabold tracking-tight text-white">
                AI Arcade
              </span>
            </div>
            <p className="hidden md:block text-[11px] text-slate-400 leading-none mt-0.5">
              {t("大模型自动游玩与双人对战")}
            </p>
          </div>
        </Link>

        {/* Nav links */}
        <nav
          aria-label={t("游戏分类")}
          className="hidden min-[1536px]:flex gap-1 rounded-xl border border-slate-800 bg-slate-900/60 p-1"
        >
          {links}
        </nav>
        <details
          ref={menu}
          className="relative min-[1536px]:hidden"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.currentTarget.open = false;
              e.currentTarget.querySelector("summary")?.focus();
            }
          }}
        >
          <summary
            aria-label={t("选择游戏类型")}
            className="flex cursor-pointer list-none items-center gap-2 rounded-xl border border-slate-700 p-2 text-sky-300 [&::-webkit-details-marker]:hidden"
          >
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden text-xs sm:inline">{t("游戏分类")}</span>
          </summary>
          <nav
            aria-label={t("游戏分类")}
            className="fixed sm:absolute left-1/2 top-16 sm:top-12 grid w-[min(94vw,23rem)] -translate-x-1/2 grid-cols-2 gap-2 rounded-2xl border border-slate-700 bg-slate-950 p-3 shadow-2xl"
          >
            {links}
          </nav>
        </details>

        <LanguagePicker />
        {(pathname === "/battle" || pathname.startsWith("/battle/")) ? (
          <Link href="/" className="text-sm font-semibold text-cyan-300">{t("返回大厅")}</Link>
        ) : (
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className={`inline-flex items-center gap-2 rounded-xl border px-2 sm:px-3.5 py-2 text-xs font-semibold transition ${
            hasApiKey
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
              : "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 glow-pulse"
          }`}
        >
          {hasApiKey ? (
            <>
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="max-w-[58px] sm:max-w-[140px] truncate font-mono text-[11px]">
                {activeModel.split("/").pop()}
              </span>
              <Settings2 className="h-3.5 w-3.5 opacity-80" />
            </>
          ) : (
            <>
              <KeyRound className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {t("配置模型")}
              </span>
            </>
          )}
        </button>
        )}
      </div>
    </header>
  );
}
