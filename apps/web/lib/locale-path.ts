import { languages, isLocale, languageTag, type Locale } from "./translate";

export const locales = Object.keys(languages) as Locale[];
export const ogLocales: Record<Locale, string> = {
  en: "en_US",
  zh: "zh_CN",
  ja: "ja_JP",
  ko: "ko_KR",
  de: "de_DE",
  fr: "fr_FR",
};

// The English edition keeps the original public URLs.
export function localized(path: string, locale: Locale) {
  if (locale === "en") return path;
  return "/" + locale + (path === "/" ? "" : path);
}
export function basePath(path: string) {
  const first = path.split("/")[1];
  return isLocale(first) && first !== "en" ? path.slice(first.length + 1) || "/" : path;
}
export function alternates(path: string, absolute: (path: string) => string) {
  return {
    ...Object.fromEntries(locales.map((l) => [languageTag(l), absolute(localized(path, l))])),
    "x-default": absolute(path),
  };
}
