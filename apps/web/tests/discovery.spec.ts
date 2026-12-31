import { english } from "../lib/english";
import { expect, test } from "@playwright/test";
import { absolute, pages, cardPath, providers } from "../lib/discovery";
import { answers, tips } from "../lib/answers";

test("sitemap contains exactly the crawlable pages, with readable HTML and unique metadata", async ({
  page,
  request,
}) => {
  test.setTimeout(150000);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const locations = await page.evaluate(
    (xml) =>
      Array.from(
        new DOMParser().parseFromString(xml, "application/xml").querySelectorAll("loc"),
        (node) => node.textContent,
      ),
    await sitemap.text(),
  );
  expect(locations.sort()).toEqual(pages.map((p) => absolute(p.path)).sort());
  const titles = new Set(),
    descriptions = new Set(),
    links = new Map<string, string[]>();
  for (let offset = 0; offset < pages.length; offset += 4)
    await Promise.all(
      pages.slice(offset, offset + 4).map(async (p) => {
        const [res, card] = await Promise.all([
          request.get(p.path, { maxRedirects: 0 }),
          request.get(cardPath(p)),
        ]);
        expect(res.status(), p.path).toBe(200);
        expect(res.headers()["x-robots-tag"] || "").not.toContain("noindex");
        expect(card.status(), cardPath(p)).toBe(200);
        expect(card.headers()["content-type"]).toContain("image/jpeg");
        const data = await page.evaluate(
          (html) => {
            const doc = new DOMParser().parseFromString(html, "text/html");
            const meta = (selector: string) => doc.querySelector(selector)?.getAttribute("content");
            const graph = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!)[
              "@graph"
            ];
            doc.querySelectorAll("script,style").forEach((el) => el.remove());
            return {
              title: doc.title,
              desc: meta('meta[name="description"]'),
              h1: Array.from(doc.querySelectorAll("h1"), (n) => n.textContent?.trim()),
              canonical: Array.from(doc.querySelectorAll('link[rel="canonical"]'), (n) =>
                n.getAttribute("href"),
              ),
              robots: meta('meta[name="robots"]'),
              og: meta('meta[property="og:url"]'),
              image: meta('meta[property="og:image"]'),
              twitter: meta('meta[name="twitter:card"]'),
              graph,
              content: doc.querySelector("main")!.textContent,
              hrefs: Array.from(doc.querySelectorAll('a[href^="/"]'), (el) => el.getAttribute("href")!),
            };
          },
          await res.text(),
        );
        const url = absolute(p.path);
        expect(data.h1, p.path).toHaveLength(1);
        expect(data.h1[0], p.path).toBeTruthy();
        expect(data.canonical.map((link) => new URL(link!).href)).toEqual([url]);
        expect(data.robots || "").not.toContain("noindex");
        expect(data.content, p.path).not.toMatch(/[\u3400-\u9fff]/);
        expect(data.title).toContain(english(p.title));
        expect(data.desc).toBe(english(p.description));
        expect(new URL(data.og!).href).toBe(url);
        expect(data.image).toBe(absolute(cardPath(p)));
        expect(data.twitter).toBe("summary_large_image");
        const types = data.graph.map((node: Record<string, string>) => node["@type"]);
        expect(types).toContain("WebSite");
        if (p.path !== "/") expect(types).toContain("BreadcrumbList");
        if (p.game) {
          expect(data.graph).toContainEqual(
            expect.objectContaining({ "@type": "VideoGame", name: english(p.name), url }),
          );
          expect(data.content).toContain(english(tips[p.path.split("/").pop()!]));
        }
        if (p.path === "/guide") {
          expect(types).toContain("FAQPage");
          for (const [q, a] of answers) {
            expect(data.content).toContain(english(q));
            expect(data.content).toContain(english(a));
          }
        }
        titles.add(data.title);
        descriptions.add(data.desc);
        links.set(p.path, data.hrefs);
      }),
    );
  expect(titles.size).toBe(pages.length);
  expect(descriptions.size).toBe(pages.length);
  const seen = new Set(["/"]);
  for (const path of seen) for (const link of links.get(path) ?? []) seen.add(link);
  expect(pages.filter((p) => !seen.has(p.path))).toEqual([]);
});

test("robots, public AI reference files and indexing exclusions", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap: " + absolute("/sitemap.xml"));
  expect(robots).toContain("Disallow: /api/");
  for (const path of ["/llms.txt", "/llms-full.txt"]) {
    const res = await request.get(path);
    expect(res.headers()["content-type"]).toContain("text/plain");
    const body = await res.text();
    for (const p of pages) expect(body).toContain(absolute(p.path));
    if (path === "/llms-full.txt")
      for (const [q, a] of answers) expect(body).toContain(english(q) + "\n\n" + english(a));
  }
  expect((await request.get("/arcade/models.json")).headers()["x-robots-tag"]).toContain("noindex");
  for (const section of ["battle", "category", "play"])
    expect((await request.get("/" + section + "/does-not-exist")).status()).toBe(404);
});

test("mobile guide, provider table and playable duel entry", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/guide", "/models", "/battle/hockey"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    if (path === "/models") await expect(page.locator("tbody tr")).toHaveCount(providers.length);
  }
  await expect(page.locator("h1")).toContainText("气垫球");
  await expect(page.locator('main input[type="password"]')).toHaveCount(2);
  await expect(page.getByRole("status")).toHaveText("等待开局", { timeout: 18000 });
  await page.getByRole("button", { name: "创建好友房" }).click();
  await expect(page.getByRole("button", { name: "返回同屏" })).toBeVisible();
});
