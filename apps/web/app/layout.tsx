import { CATEGORIES, GAMES } from "@/lib/catalog";
import Link from "next/link";
import { brand, origin } from "@/lib/discovery";
import { duelIds } from "@/lib/duel-catalog";
import type { Metadata } from "next";
import "./globals.css";
import { AIProvider } from "@/components/AIProvider";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  applicationName: brand,
  title: brand,
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: "/apple-touch-icon.png",
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : {},
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Outfit:wght@600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-sky-500/30 selection:text-sky-200">
        <AIProvider>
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
                <p>GoalGazer AI Arcade · 自备 API Key · 对战配置可选择保存到本机</p>
                <nav aria-label="了解平台" className="flex flex-wrap justify-center gap-4 text-slate-300">
                  <Link href="/guide">新手指南</Link>
                  <Link href="/models">模型平台</Link>
                  <Link href="/battle">对战大厅</Link>
                  <a href="https://github.com/wu55246842/GoalGazer" target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                </nav>
                <p>
                  已收录 {CATEGORIES.length} 大游戏类型 · {GAMES.length} 款单人游戏 · {duelIds.length}{" "}
                  款双人对战
                </p>
              </div>
            </footer>
          </div>
        </AIProvider>
      </body>
    </html>
  );
}
