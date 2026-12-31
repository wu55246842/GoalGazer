import { absolute, home, pages, guide, models, providers } from "./discovery";
import { answers, modelAnswers, tips } from "./answers";
import { protocols, type Protocol } from "./platforms";
import { languages, languageTag, type Locale } from "./translate";
import { locales, localized } from "./locale-path";
import { translateFor } from "./seo";

const labels: Record<Locale, string[]> = {
  en: ["Main pages", "Game rules and FAQ", "XML sitemap", "Source code", "Languages"],
  zh: ["主要页面", "游戏规则和常见问题", "XML 站点地图", "源代码", "语言版本"],
  ja: ["主なページ", "ゲームのルールとよくある質問", "XML サイトマップ", "ソースコード", "言語"],
  ko: ["주요 페이지", "게임 규칙 및 자주 묻는 질문", "XML 사이트맵", "소스 코드", "언어"],
  de: ["Hauptseiten", "Spielregeln und häufige Fragen", "XML-Sitemap", "Quellcode", "Sprachen"],
  fr: [
    "Pages principales",
    "Règles des jeux et questions fréquentes",
    "Plan du site XML",
    "Code source",
    "Langues",
  ],
};
export function reference(locale: Locale, full: boolean) {
  const t = translateFor(locale);
  const url = (path: string) => absolute(localized(path, locale));
  const lines: string[] = [];
  const [main, rules, map, source, editions] = labels[locale];
  if (full) {
    for (const p of pages) {
      lines.push((p === home ? "# " : "## ") + t(p.name), "", url(p.path), "", t(p.description), "");
      if (p.game) lines.push(t(tips[p.path.split("/").pop()!]), "");
      if (p === models) {
        for (const [, provider] of providers)
          lines.push(
            "- " +
              t(provider.name) +
              " · " +
              provider.model +
              " · " +
              protocols[provider.protocol as Protocol],
          );
        lines.push("");
      }
      for (const [q, a] of p === guide ? answers : p === models ? modelAnswers : [])
        lines.push("### " + t(q), "", t(a), "");
    }
  } else {
    lines.push("# " + home.name, "", "> " + t(home.description));
    for (const group of [home, ...pages.filter((p) => pages.some((q) => q.parent === p))]) {
      lines.push("", "## " + (group === home ? main : t(group.name)), "");
      for (const p of pages.filter((p) => (group === home ? !p.parent : p.parent === group)))
        lines.push("- [" + t(p.name) + "](" + url(p.path) + ") — " + t(p.description));
    }
    lines.push(
      "",
      "## " + editions,
      "",
      ...locales.map((l) => "- [" + languages[l] + "](" + absolute(localized("/llms.txt", l)) + ")"),
      "",
      "## Optional",
      "",
      "- [" + rules + "](" + url("/llms-full.txt") + ")",
      "- [" + map + "](" + absolute("/sitemap.xml") + ")",
      "- [" + source + "](https://github.com/wu55246842/GoalGazer)",
      "",
    );
  }
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Language": languageTag(locale),
      "X-Robots-Tag": "noindex",
    },
  });
}
