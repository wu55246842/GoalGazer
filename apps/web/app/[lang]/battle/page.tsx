import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/translate";
import { T } from "@/components/Language";
import { SiteLink as Link } from "@/components/Language";
import Battle from "@/components/Battle";
import { PageSchema } from "@/components/PageSchema";
import { battle, versusPages } from "@/lib/discovery";
export function generateMetadata({ params }: { params: { lang?: Locale } }) {
  return pageMetadata(battle, params.lang);
}
export default function Lobby() {
  return (
    <>
      <PageSchema page={battle} />
      <Battle />
      <section className="mx-auto max-w-7xl px-4 sm:px-7">
        <h2 className="mb-4 text-xl font-bold">
          <T value={"双人对战游戏与规则"} />
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {versusPages.map((page) => (
            <Link
              key={page.path}
              href={page.path}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 hover:border-cyan-400"
            >
              {!["hockey", "bubble", "orbit", "trails"].some((id) => page.path === "/battle/" + id) && (
                <img
                  className="rounded-xl mb-3 w-full aspect-video object-cover"
                  src={"/previews/" + page.path.split("/").pop() + ".jpg"}
                  alt=""
                  loading="lazy"
                  width={1200}
                  height={700}
                />
              )}
              <h3 className="font-bold text-sky-300">
                <T value={page.name} /> →
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                <T value={page.description} />
              </p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
