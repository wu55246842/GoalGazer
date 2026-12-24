"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOpenRouter } from "@/components/OpenRouterProvider";
import {
  Bot,
  Crosshair,
  KeyRound,
  LayoutGrid,
  Settings2,
  Shield,
  Puzzle,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const { hasApiKey, activeModel, setIsSettingsOpen } = useOpenRouter();

  const navItems = [
    { href: "/", label: "选择类型", icon: LayoutGrid },
    { href: "/category/tower-defense", label: "塔防策略", icon: Shield },
    { href: "/category/turn-based", label: "回合挑战", icon: Puzzle },
    { href: "/category/shooter", label: "动作射击", icon: Crosshair },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070b14]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-purple-600 text-white shadow-lg shadow-sky-500/20 group-hover:scale-105 transition">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-extrabold tracking-tight text-white">
                AI Arcade
              </span>
              <span className="hidden lg:inline-block rounded-md border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                OPENROUTER AUTOPILOT
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-400 leading-none mt-0.5">
              纯 LLM 驱动全自动玩游戏竞技场
            </p>
          </div>
        </Link>

        {/* Nav links */}
        <nav className="hidden lg:flex items-center gap-1 rounded-xl border border-slate-800/80 bg-slate-900/60 p-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-sky-500/20 text-sky-300 border border-sky-400/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* OpenRouter Config trigger */}
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            hasApiKey
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
              : "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 glow-pulse"
          }`}
        >
          {hasApiKey ? (
            <>
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="max-w-[140px] truncate font-mono text-[11px]">
                {activeModel.split("/").pop()}
              </span>
              <Settings2 className="h-3.5 w-3.5 opacity-80" />
            </>
          ) : (
            <>
              <KeyRound className="h-3.5 w-3.5 text-amber-300" />
              <span>配置 OpenRouter Key</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
