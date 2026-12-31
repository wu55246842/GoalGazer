import { english } from "@/lib/english";
import { absolute, brand, cardPath, home, guide, models, pages, type PageInfo } from "@/lib/discovery";
import type { Answers } from "@/lib/answers";

// Keep the graph limited to public, server-rendered facts. No match or account data.
export function PageSchema({ page, questions }: { page: PageInfo; questions?: Answers }) {
  const url = absolute(page.path);
  const website = absolute("/#website");
  const id = url + "#page";
  const picture = absolute(cardPath(page));
  const primary = page.game
    ? "VideoGame"
    : page === guide
      ? "FAQPage"
      : page === models
        ? "WebPage"
        : "CollectionPage";
  const children = pages.filter(
    (p) => p.parent?.path === page.path || (page === home && !p.parent && p !== home),
  );
  const graph: object[] = [
    {
      "@type": "WebSite",
      "@id": website,
      name: brand,
      alternateName: ["AI Arcade", "GoalGazer"],
      url: absolute("/"),
      inLanguage: "en",
    },
    {
      "@type": page.game ? "WebPage" : primary,
      "@id": id,
      url,
      name: page.title,
      description: page.description,
      inLanguage: "en",
      image: picture,
      isPartOf: { "@id": website },
      ...(page !== home ? { breadcrumb: { "@id": url + "#breadcrumbs" } } : {}),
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
  if (page !== home)
    graph.push({
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumbs",
      itemListElement: [home, ...(page.parent ? [page.parent] : []), page].map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        item: absolute(item.path),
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
      inLanguage: "en",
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
        url: absolute(p.path),
      })),
    });
  const data = { "@context": "https://schema.org", "@graph": graph };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data, (_, value) => english(value)).replace(/</g, "\\u003c"),
      }}
    />
  );
}
