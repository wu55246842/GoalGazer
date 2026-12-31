"use client";
import { useTranslation } from "@/components/Language";
import { SiteLink as Link } from "@/components/Language";
import { guide, models, pages, type PageInfo } from "@/lib/discovery";
import { tips, type Answers } from "@/lib/answers";

export function ReadingHeader({ page }: { page: PageInfo }) {
  const t = useTranslation();
  return (
    <header className="mb-8">
      <nav aria-label={t("当前位置")} className="mb-5 flex gap-3 text-sm text-slate-400">
        <Link href="/" className="text-sky-300">
          {t("游戏大厅")}
        </Link>
        <span>/</span>
        {t(page.name)}
      </nav>
      <h1 className="text-3xl font-bold text-white sm:text-4xl">{t(page.name)}</h1>
      <p className="mt-4 leading-7 text-slate-300">{t(page.description)}</p>
    </header>
  );
}

export function Questions({ items }: { items: Answers }) {
  const t = useTranslation();
  return (
    <section className="divide-y divide-slate-800">
      {items.map(([q, a], i) => (
        <article key={q} id={"q" + (i + 1)} className="scroll-mt-20 py-5">
          <h2 className="mb-2 text-lg font-bold text-white">
            <a href={"#q" + (i + 1)}>{t(q)}</a>
          </h2>
          <p className="text-sm leading-7 text-slate-300 sm:text-base">{t(a)}</p>
        </article>
      ))}
    </section>
  );
}

export function ReadingLinks({ items }: { items: PageInfo[] }) {
  const t = useTranslation();
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.path}
          href={item.path}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-sky-300 hover:border-sky-400"
        >
          {t(item.name)} →
        </Link>
      ))}
    </div>
  );
}

export function GameNotes({ page }: { page: PageInfo }) {
  const t = useTranslation();
  const id = page.path.split("/").pop()!;
  const related = pages.filter((p) => p.parent?.path === page.parent!.path && p.path !== page.path);
  return (
    <section className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
      <div className="grid gap-6 rounded-2xl border border-slate-800 bg-[#0d1426] p-5 md:grid-cols-2 sm:p-7">
        <div>
          <h2 className="mb-3 text-lg font-bold text-white">{t("怎么玩？")} · {t(page.name)}</h2>
          <p className="text-sm leading-7 text-slate-300">{t(page.description)}</p>
          {page.game?.english && (
            <p className="mt-2 text-xs text-slate-400">
              {page.game.english} · {t(page.section)}
            </p>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-lg font-bold text-white">{t("观战时看什么？")}</h2>
          <p className="text-sm leading-7 text-slate-300">{t(tips[id])}</p>
        </div>
        <div className="border-t border-slate-800 pt-5 md:col-span-2">
          <h2 className="mb-3 font-semibold text-white">{t("继续探索")}</h2>
          <ReadingLinks items={[...related, guide, models]} />
        </div>
      </div>
    </section>
  );
}
