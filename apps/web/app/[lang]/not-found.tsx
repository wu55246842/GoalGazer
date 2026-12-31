import { T } from "@/components/Language";
import React from "react";
import { SiteLink as Link } from "@/components/Language";
import { ArrowLeft, Bot } from "lucide-react";

export const metadata = { title: "Page not found · GoalGazer", robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-sky-400">
        <Bot className="h-7 w-7" />
      </div>
      <h1 className="font-display text-3xl font-extrabold text-white">
        <T value={"未找到该页面或游戏"} />
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        <T value={"该路径不存在，请返回大厅重新选择游戏类型。"} />
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:brightness-110 transition"
      >
        <ArrowLeft className="h-4 w-4" />
        <T value={"返回首页选择类型"} />
      </Link>
    </div>
  );
}
