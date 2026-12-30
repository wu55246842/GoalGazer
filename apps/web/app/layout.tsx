import { CATEGORIES, GAMES } from "@/lib/catalog";
import type { Metadata } from "next";
import "./globals.css";
import { OpenRouterProvider } from "@/components/OpenRouterProvider";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "AI Arcade — OpenRouter LLM 全自动玩游戏网站",
  description:
    "选择游戏，填入你的 OpenRouter API Key，观看 LLM 大模型全自动游玩塔防、射击、回合挑战、体育竞速、模拟经营、桌面对战、逻辑解谜与街机游戏，实时展示战术理由与决策指令。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Outfit:wght@600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-sky-500/30 selection:text-sky-200">
        <OpenRouterProvider>
          <div className="relative min-h-screen flex flex-col grid-bg">
            {/* Ambient background radial accents */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
              <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-sky-500/10 blur-[120px]" />
              <div className="absolute top-1/3 right-1/5 h-96 w-96 rounded-full bg-purple-600/10 blur-[130px]" />
            </div>

            <Navbar />

            <main className="flex-1">{children}</main>

            <footer className="border-t border-slate-800/70 bg-[#050811]/80 py-6 mt-12">
              <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
                <p>
                  AI Arcade · 纯 LLM 自动游玩平台（OpenRouter BYOK · 对战密钥不保存）
                </p>
                <p>已收录 {CATEGORIES.length} 大游戏类型 · {GAMES.length} 款单人游戏 · 4 款双人对战</p>
              </div>
            </footer>
          </div>
        </OpenRouterProvider>
      </body>
    </html>
  );
}
