"use client";
import { useLanguage } from "./Language";
import { languageTag } from "@/lib/translate";
import { localized } from "@/lib/locale-path";
import { tips } from "@/lib/answers";
import { absolute, brand, cardPath, home, pages, type PageInfo } from "@/lib/discovery";
import type { Answers } from "@/lib/answers";

// Keep the graph limited to public, server-rendered facts. No match or account data.
export function PageSchema({ page, questions }: { page: PageInfo; questions?: Answers }) {
  const { locale, t } = useLanguage();
  const link = (path: string) => absolute(localized(path, locale));
  const url = link(page.path);
  const website = link("/") + "#website";
  const id = url + "#page";
  const picture = absolute(cardPath(page, locale));
  const primary = page.game ? "WebPage" : questions ? "FAQPage" : "CollectionPage";
  const children = pages.filter(
    (p) => p.parent?.path === page.path || (page.path === home.path && !p.parent && p !== home),
  );
  const graph: object[] = [
    {
      "@type": "WebSite",
      "@id": website,
      name: brand,
      alternateName: ["AI Arcade", "GoalGazer"],
      url: link("/"),
      inLanguage: languageTag(locale),
    },
    {
      "@type": primary,
      "@id": id,
      url,
      name: page.title,
      ...(page.game ? { abstract: tips[page.path.split("/").pop()!] } : {}),
      description: page.description,
      inLanguage: languageTag(locale),
      image: picture,
      isPartOf: { "@id": website },
      ...(page.path !== home.path ? { breadcrumb: { "@id": url + "#breadcrumbs" } } : {}),
      ...(questions
        ? {
            mainEntity: questions.map(([name, text]) => ({
              "@type": "Question",
              name,
              acceptedAnswer: { "@type": "Answer", text },
            })),
          }
        : page.game
          ? { mainEntity: { "@id": url + "#game" } }
          : children.length
            ? { mainEntity: { "@id": url + "#list" } }
            : {}),
    },
  ];
  if (page.path !== home.path)
    graph.push({
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumbs",
      itemListElement: [home, ...(page.parent ? [page.parent] : []), page].map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        item: link(item.path),
      })),
    });
  if (page.game)
    graph.push({
      "@type": "VideoGame",
      "@id": url + "#game",
      url,
      name: page.name,
      alternateName: page.game.english,
      description: page.description,
      image: picture,
      genre: page.game.genre,
      inLanguage: languageTag(locale),
      gamePlatform: "Web browser",
      applicationCategory: "GameApplication",
      numberOfPlayers: { "@type": "QuantitativeValue", value: page.game.players },
      playMode:
        page.game.players === 1 ? "https://schema.org/SinglePlayer" : "https://schema.org/MultiPlayer",
      mainEntityOfPage: { "@id": id },
    });
  if (children.length)
    graph.push({
      "@type": "ItemList",
      "@id": url + "#list",
      numberOfItems: children.length,
      itemListElement: children.map((p, i) => ({
        "@type": "ListItem",
        name: p.name,
        position: i + 1,
        url: link(p.path),
      })),
    });
  const data = { "@context": "https://schema.org", "@graph": graph };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data, (_, value) => t(value)).replace(/</g, "\\u003c"),
      }}
    />
  );
}
