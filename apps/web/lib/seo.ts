import type { Metadata } from "next";
import { absolute, brand, cardPath, home, type PageInfo } from "./discovery";
import { localized, alternates, locales, ogLocales } from "./locale-path";
import { translator, type Dictionary, type Locale } from "./translate";
import en from "./locales/en.json";
import ja from "./locales/ja.json";
import ko from "./locales/ko.json";
import de from "./locales/de.json";
import fr from "./locales/fr.json";

// Only server layouts, metadata, and static generators import all dictionaries.
export const catalogs: Record<Locale, Dictionary> = { en, zh: {}, ja, ko, de, fr };
const translations = new Map(locales.map((l) => [l, translator(catalogs[l])]));
export function translateFor(locale: Locale) {
  return translations.get(locale)!;
}
export function pageMetadata(page: PageInfo, locale: Locale = "en"): Metadata {
  const t = translateFor(locale);
  const url = absolute(localized(page.path, locale));
  const title = t(page.title) + (page === home ? "" : " · GoalGazer");
  const description = t(page.description);
  const image = { url: absolute(cardPath(page, locale)), width: 1200, height: 630, alt: t(page.title) };
  return {
    title,
    description,
    alternates: { canonical: url, languages: alternates(page.path, absolute) },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: brand,
      locale: ogLocales[locale],
      alternateLocale: locales.filter((l) => l !== locale).map((l) => ogLocales[l]),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
