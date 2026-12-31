"use client";
import { createContext, useContext, useEffect, useMemo, useState, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Globe2 } from "lucide-react";
import { isLocale, languages, languageTag, translator, type Locale, type Dictionary } from "@/lib/translate";
import type { ComponentProps } from "react";
import { localized, basePath, locales, ogLocales } from "@/lib/locale-path";
import { pageAt, absolute, cardPath } from "@/lib/discovery";
const storageKey = "goalgazer.language";
const labels = { en: "Language", zh: "语言", ja: "言語", ko: "언어", de: "Sprache", fr: "Langue" };
const loaders: Record<Locale, () => Promise<Dictionary>> = {
  en: async () => (await import("@/lib/locales/en.json")).default,
  zh: async () => ({}),
  ja: async () => (await import("@/lib/locales/ja.json")).default,
  ko: async () => (await import("@/lib/locales/ko.json")).default,
  de: async () => (await import("@/lib/locales/de.json")).default,
  fr: async () => (await import("@/lib/locales/fr.json")).default,
};
type State = {
  locale: Locale;
  messages: Dictionary;
  t: ReturnType<typeof translator>;
  choose: (locale: Locale) => void;
};
const Language = createContext<State | null>(null);
export const useLanguage = () => useContext(Language)!;
export const useTranslation = () => useLanguage().t;
export function T({ value }: { value: ReactNode }) {
  return useTranslation()(value);
}

export function LanguageProvider({
  children,
  initial,
  messages,
}: {
  children: ReactNode;
  initial: Locale;
  messages: Dictionary;
}) {
  const pathname = usePathname();
  const path = basePath(pathname);
  const [current, set] = useState<{ locale: Locale; messages: Dictionary }>({ locale: initial, messages });
  const [choice, select] = useState<Locale>(initial);
  const t = useMemo(() => translator(current.messages), [current.messages]);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (initial === "en" && isLocale(stored)) select(stored);
    } catch {}
  }, [initial]);
  useEffect(() => {
    if (choice === current.locale) return;
    let live = true;
    (choice === initial ? Promise.resolve(messages) : loaders[choice]())
      .then((messages) => {
        if (live) set({ locale: choice, messages });
      })
      .catch(() => {
        if (live) select(current.locale);
      });
    return () => {
      live = false;
    };
  }, [choice, current.locale, initial, messages]);
  // Keep the iframe and model sessions alive while changing the public URL.
  useEffect(() => {
    const locale = current.locale;
    document.documentElement.lang = languageTag(locale);
    const page = pageAt(path);
    if (!page) return;
    const target = localized(path, locale);
    if (location.pathname !== target)
      history.replaceState(null, "", target + location.search + location.hash);
    const url = absolute(target),
      title = t(page.title) + (path === "/" ? "" : " · GoalGazer");
    document.title = title;
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
    const meta = (name: string, value: string) =>
      document
        .querySelector('meta[name="' + name + '"],meta[property="' + name + '"]')
        ?.setAttribute("content", value);
    meta("description", t(page.description));
    meta("og:url", url);
    meta("og:locale", ogLocales[locale]);
    const others = locales.filter((l) => l !== locale);
    document.querySelectorAll('meta[property="og:locale:alternate"]').forEach((n, i) => {
      if (others[i]) n.setAttribute("content", ogLocales[others[i]]);
    });
    for (const kind of ["og", "twitter"]) {
      meta(kind + ":title", title);
      meta(kind + ":description", t(page.description));
      meta(kind + ":image", absolute(cardPath(page, locale)));
      meta(kind + ":image:alt", t(page.title));
    }
  }, [pathname, path, current.locale, t]);
  function choose(locale: Locale) {
    select(locale);
    try {
      localStorage.setItem(storageKey, locale);
    } catch {}
  }
  return <Language.Provider value={{ ...current, t, choose }}>{children}</Language.Provider>;
}
export function LanguagePicker() {
  const { locale, choose } = useLanguage();
  return (
    <label className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/80 px-2 py-2 text-xs font-medium text-sky-200 focus-within:ring-2 focus-within:ring-cyan-400">
      <Globe2 size={15} aria-hidden="true" className="hidden sm:block" />
      <select
        id="site-language"
        aria-label={labels[locale]}
        value={locale}
        onChange={(e) => {
          const v = e.target.value;
          if (isLocale(v)) choose(v);
        }}
        className="max-w-[6rem] cursor-pointer bg-transparent outline-none"
      >
        {Object.entries(languages).map(([id, name]) => (
          <option lang={id} key={id} value={id} className="bg-slate-950 text-white">
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

// Only public display strings enter the sandbox. Locale changes leave the
// game instance, the independent clocks and the model channels intact.
export function useFrameLanguage() {
  const { locale, messages } = useLanguage();
  const frame = useRef<HTMLIFrameElement | null>(null);
  function send(node: HTMLIFrameElement) {
    frame.current = node;
    node.contentWindow?.postMessage({ type: "gg:language", locale, messages }, "*");
  }
  useEffect(() => {
    if (frame.current?.isConnected) send(frame.current);
  }, [locale, messages]);
  return send;
}

export function GamePreview({ id, name, extension }: { id: string; name: string; extension: string }) {
  const t = useTranslation();
  return (
    <SiteLink
      href={"/play/" + id}
      aria-label={t("预览并进入" + name)}
      className="relative block overflow-hidden"
    >
      <Image
        src={"/previews/" + id + "." + extension}
        alt={t(name + "开局画面")}
        width={1260}
        height={819}
        unoptimized
        className="w-full transition-transform duration-500 group-hover:scale-[1.025]"
      />
    </SiteLink>
  );
}

export function SiteLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { locale } = useLanguage();
  return <Link {...props} href={localized(href, locale)} />;
}
export function LanguageLinks() {
  const { locale, choose } = useLanguage();
  const path = basePath(usePathname());
  if (!pageAt(path)) return null;
  return (
    <nav
      aria-label={labels[locale]}
      className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-slate-400"
    >
      {locales.map((l) => (
        <a
          key={l}
          href={localized(path, l)}
          lang={languageTag(l)}
          hrefLang={languageTag(l)}
          aria-current={l === locale ? "page" : undefined}
          className="hover:text-white aria-[current=page]:text-sky-300"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            choose(l);
          }}
        >
          {languages[l]}
        </a>
      ))}
    </nav>
  );
}
