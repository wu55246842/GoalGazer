import { localized } from "../lib/locale-path";
import { test, expect, type Page } from "@playwright/test";
import { languages, languageTag, type Locale } from "../lib/translate";
import { home } from "../lib/discovery";
import en from "../lib/locales/en.json";
import ja from "../lib/locales/ja.json";
import ko from "../lib/locales/ko.json";
import de from "../lib/locales/de.json";
import fr from "../lib/locales/fr.json";

test.use({ storageState: { cookies: [], origins: [] }, locale: "zh-CN" });
const labels: Record<Locale, Record<string, string>> = { en, zh: {}, ja, ko, de, fr };
const get = (locale: Locale, key: string) => labels[locale][key] ?? key;
async function selectLanguage(page: Page, locale: Locale) {
  await page.locator("#site-language").selectOption(locale);
  await expect(page.locator("html")).toHaveAttribute("lang", languageTag(locale));
}

test("English is served before JavaScript runs and translation keys match", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain('lang="en"');
  expect(html).toContain(en["让大模型自动玩游戏"]);
  for (const dict of [ja, ko, de, fr]) expect(Object.keys(dict)).toEqual(Object.keys(en));
});
for (const locale of Object.keys(languages) as Locale[]) {
  test("Locale and navigation · " + locale, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText("Watch AI play games");
    await selectLanguage(page, locale);
    const t = (key: string) => get(locale, key);
    await expect(page.locator("h1")).toContainText(t("让大模型自动玩游戏"));
    await expect(page.locator("main")).toContainText(t(home.description));
    await page.screenshot({ path: info.outputPath("home-" + locale + ".png") });
    await page.getByRole("button", { name: t("立即配置 API Key") }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(t("AI 模型设置"));
    await expect(dialog.getByRole("button", { name: t("测试连接") })).toBeVisible();
    await dialog.getByRole("button", { name: t("关闭"), exact: true }).click();
    await expect(page).toHaveURL(localized("/", locale));
    await page
      .locator('a[href="' + localized("/battle/apex", locale) + '"]')
      .first()
      .click();
    await expect(page.locator("h1")).toContainText(t("云端竞速"));
    await expect(page.getByRole("status")).toHaveText(t("等待开局"), { timeout: 15000 });
    await expect(page.locator("fieldset")).toHaveCount(2);
    await expect(page).toHaveURL(localized("/battle/apex", locale));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", languageTag(locale));
    await expect(page.locator("#site-language")).toHaveValue(locale);
    for (const path of ["/guide", "/models", "/category/logic", "/play/star-route"]) {
      await page.goto(localized(path, locale));
      await expect(page.locator("html")).toHaveAttribute("lang", languageTag(locale));
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
    }
    await expect(page.locator("h1")).toContainText(t("星潮航线"));
    const game = page.frameLocator("iframe");
    await expect(game.locator("html")).toHaveAttribute("lang", languageTag(locale));
    await expect(game.locator("h1")).toHaveText(t("星潮航线"));
    expect(errors).toEqual([]);
  });
}
test("Changing languages during a live duel keeps the same game and model requests", async ({ page }) => {
  let calls = 0;
  await page.route("https://openrouter.ai/api/v1/chat/completions", (r) => {
    const model = r.request().postDataJSON().model;
    calls++;
    return r.fulfill({
      json: {
        model,
        choices: [{ message: { content: "2B" }, finish_reason: "stop" }],
        usage: { total_tokens: 10 },
      },
    });
  });
  await page.goto("/battle/apex");
  await expect(page.getByRole("status")).toHaveText("Ready to start", { timeout: 15000 });
  for (const [i, name] of ["one", "two"].entries()) {
    const seat = page.locator("fieldset").nth(i);
    await seat.locator('input[id$="-model"]').fill("test/" + name);
    await seat.locator("input[type=password]").fill("mock-" + name);
  }
  await page.getByRole("button", { name: "Start battle" }).click();
  await expect(page.getByRole("status")).toHaveText("Match in progress");
  await expect(page.locator("time")).not.toHaveText("00:00");
  const frame = page.frames()[1];
  await expect(page.locator("aside")).toContainText(/Speed \d+ · Nitro \d+ · Overtakes \d+/);
  await selectLanguage(page, "zh");
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  await expect(page.locator("time")).not.toHaveText("00:00");
  await expect(page).toHaveURL("/zh/battle/apex");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://goalgazer.xyz/zh/battle/apex",
  );
  expect(frame.isDetached()).toBe(false);
  await expect(frame.locator("html")).toHaveAttribute("lang", "zh-CN");
  await page.getByText("结束对局", { exact: true }).click();
  expect(calls).toBe(2);
});

test("Explicit language links work with JavaScript disabled and a different saved preference", async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    storageState: {
      cookies: [],
      origins: [{ origin: baseURL!, localStorage: [{ name: "goalgazer.language", value: "de" }] }],
    },
  });
  try {
    const page = await ctx.newPage();
    await page.goto("/fr/guide");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.locator("main h1")).toHaveText(fr["新手指南"]);
    await page.locator('a[hreflang="ja"]').click();
    await expect(page).toHaveURL("/ja/guide");
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await page.locator('main a[href="/ja/models"]').first().click();
    await expect(page.locator("main h1")).toHaveText(ja["模型平台与接口"]);
  } finally {
    await ctx.close();
  }
});
test("Changing the edition keeps the FAQ anchor and a shared URL overrides saved settings", async ({
  page,
}) => {
  await page.goto("/de/guide#q3");
  await selectLanguage(page, "ko");
  await expect(page).toHaveURL("/ko/guide#q3");
  await page.goto("/fr/guide#q2");
  await expect(page.locator("#site-language")).toHaveValue("fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.goto("/");
  await expect(page).toHaveURL("/ko");
});
