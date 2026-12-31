"use client";
import { createContext, useContext, useEffect, useMemo, useState, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Globe2 } from "lucide-react";
import { isLocale, languages, languageTag, translator, type Locale, type Dictionary } from "@/lib/translate";
import en from "@/lib/locales/en.json";
import { pageAt } from "@/lib/discovery";
const storageKey = "goalgazer.language";
const labels = { en: "Language", zh: "语言", ja: "言語", ko: "언어", de: "Sprache", fr: "Langue" };
const loaders: Record<Locale, () => Promise<Dictionary>> = {
  en: async () => en,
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

export function LanguageProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [current, set] = useState<{ locale: Locale; messages: Dictionary }>({ locale: "en", messages: en });
  const [choice, select] = useState<Locale>("en");
  const t = useMemo(() => translator(current.messages), [current.messages]);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (isLocale(stored)) select(stored);
    } catch {}
  }, []);
  useEffect(() => {
    if (choice === current.locale) return;
    let live = true;
    loaders[choice]()
      .then((messages) => {
        if (live) set({ locale: choice, messages });
      })
      .catch(() => {
        if (live) select(current.locale);
      });
    return () => {
      live = false;
    };
  }, [choice, current.locale]);
  useEffect(() => {
    document.documentElement.lang = languageTag(current.locale);
    const page = pageAt(path);
    if (!page) return;
    document.title = t(page.title) + (path === "/" ? "" : " · GoalGazer");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t(page.description));
  }, [path, t, current.locale]);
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
    <Link href={"/play/" + id} aria-label={t("预览并进入" + name)} className="relative block overflow-hidden">
      <Image
        src={"/previews/" + id + "." + extension}
        alt={t(name + "开局画面")}
        width={1260}
        height={819}
        unoptimized
        className="w-full transition-transform duration-500 group-hover:scale-[1.025]"
      />
    </Link>
  );
}
