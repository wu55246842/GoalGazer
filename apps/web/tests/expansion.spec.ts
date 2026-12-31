import { test, expect, type Page } from "@playwright/test";

const catalog = {
  sports: ["wind-archer", "neon-sprint"],
  management: ["sunrise-bakery", "tide-grid"],
  tabletop: ["rune-trials", "jade-lines"],
};
const api = "https://openrouter.ai/api/v1/chat/completions";
const frame = (page: Page) => page.frameLocator("iframe");
const start = (page: Page) => page.getByRole("button", { name: "启动 AI 自动游玩" });

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.**/**", (r) => r.abort());
  await page.route("https://openrouter.ai/**", (r) => r.abort());
  await page.route("**/api/openrouter", (r) => r.abort());
  await page.addInitScript(() => {
    if (window === top)
      localStorage.setItem(
        "ai_arcade_openrouter_config_v1",
        JSON.stringify({ apiKey: "test-only", visionEnabled: true }),
      );
  });
  page.on("pageerror", (e) => {
    throw e;
  });
});

test("首页可直接进入五款开源游戏，桌面和窄屏尺寸无横向滚动", async ({ page }, info) => {
  await page.goto("/");
  const links = page.getByRole("region", { name: "最近上架" }).getByRole("link");
  await expect(links).toHaveCount(5);
  expect(await links.evaluateAll((elements) => elements.map((e) => e.getAttribute("href")))).toEqual(
    ["emoji-minesweeper","sudokuflow","classic-snake","brick-breaker","four-in-row"].map((id) => "/zh/play/" + id),
  );
  for (const width of [1440, 1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 930 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width === 1440 || width === 390) {
      await expect
        .poll(() =>
          page
            .locator("main img")
            .evaluateAll((elements) => elements.every((el) => (el as HTMLImageElement).naturalWidth > 0)),
        )
        .toBeTruthy();
      await page.screenshot({ path: info.outputPath("home-" + width + ".png") });
    }
  }
  await links.first().click();
  await expect(start(page)).toBeEnabled();
});

test("手机分类菜单、游戏预览和画布完整显示", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.locator("main a[href^='/zh/category/']")).toHaveCount(8);
  for (const [category, ids] of Object.entries(catalog)) {
    await page.locator("summary").click();
    const menu = page.locator("details nav");
    await expect(menu.locator("a")).toHaveCount(8);
    await menu.locator('a[href="/zh/category/' + category + '"]').click();
    await expect(page.locator("details")).not.toHaveAttribute("open", "");
    for (const id of ids) {
      await expect(page).toHaveURL("/zh/category/" + category);
      const img = page.locator('a[aria-label^="预览并进入"] img[src="/previews/' + id + '.webp"]');
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1260);
      await img.click();
      await expect(start(page)).toBeEnabled();
      await expect(frame(page).locator("canvas")).toBeVisible();
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: info.outputPath(id + "-mobile.png") });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      const child = page.frames().find((f) => f.parentFrame())!;
      expect(
        await child.evaluate(() => document.documentElement.scrollHeight - innerHeight),
      ).toBeLessThanOrEqual(1);
      await page.locator('main a[href="/zh/category/' + category + '"]').click();
    }
  }
});

type Move = Record<string, string>;
type View = {
  legalMoves: Move[];
  remainingTurns: number;
  wind: number;
  meters: number;
  drift: number;
  course: { block: number; pad: number }[];
  boost: number;
  goods: string[];
  dailyOrders: number[][];
  forecast: { sun: number; wind: number }[];
  hand: { suit: string; power: number; id: string }[];
  rounds: { field: string; opponent: number }[];
  gold: string[];
};

// These strategies see only the request body, never the private game instance.
function choose(id: string, s: View): Move | undefined {
  const moves = s.legalMoves;
  switch (id) {
    case "wind-archer":
      return moves.find((m) => Number(m.aim) === (-s.wind * s.meters) / 10 - s.drift);
    case "neon-sprint": {
      const safe = moves.filter(
        (m) => Number(m.lane) !== s.course[0].block && m.action === (s.boost ? "BOOST" : "DRIVE"),
      );
      return (
        safe.find((m) => Number(m.lane) === s.course[0].pad) ?? safe.find((m) => m.lane === "1") ?? safe[0]
      );
    }
    case "sunrise-bakery":
      return moves.find((m) => m.product === s.goods[s.dailyOrders[0].indexOf(2)]);
    case "tide-grid":
      return moves.find((m) => m.action === (s.forecast[0].sun > s.forecast[0].wind ? "SOLAR" : "WIND"));
    case "rune-trials": {
      const r = s.rounds[0];
      const card = s.hand.find(
        (v) =>
          v.suit === r.field &&
          ((v.power + 2 === r.opponent && v.power % 2 === 0) ||
            (v.power + 3 === r.opponent && v.power % 2 === 1)),
      );
      return moves.find((m) => m.id === card?.id);
    }
    case "jade-lines": {
      const plan = ["C1", "A1", "B4", "A3", ...(s.gold.includes("D4") ? ["D4", "D3"] : ["D3", "D1"])];
      return moves.find((m) => m.cell === plan[6 - s.remainingTurns]);
    }
  }
}

for (const id of Object.values(catalog).flat()) {
  test(id + " 从可见信息自动游玩到胜利并重新开局", async ({ page }, info) => {
    let calls = 0;
    await page.route(api, async (route) => {
      const content = route.request().postDataJSON().messages[1].content;
      expect(content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/);
      const state = JSON.parse(content[0].text.split("\n")[0]) as View;
      const move = choose(id, state);
      expect(move).toBeDefined();
      calls++;
      await route.fulfill({
        json: {
          choices: [{ message: { content: JSON.stringify({ ...move, reasoning: "自动决策 " + calls }) } }],
        },
      });
    });
    await page.goto("/play/" + id);
    await expect(start(page)).toBeEnabled();
    await page.screenshot({ path: info.outputPath(id + ".png") });
    await start(page).click();
    const result = frame(page).locator("#result");
    await expect(result).toHaveAttribute("data-phase", "victory", { timeout: 25000 });
    expect(calls).toBeGreaterThanOrEqual(3);
    await expect(page.getByText("自动决策 " + calls, { exact: true })).toBeVisible();
    await page.getByTitle("重置对局").click();
    await expect(result).toHaveAttribute("data-phase", "idle");
    await expect(frame(page).locator("section")).toContainText("0/");
  });
}

test("电站应急储备用完后停电，自动托管结束", async ({ page }) => {
  let calls = 0;
  await page.route(api, async (route) => {
    const s = JSON.parse(route.request().postDataJSON().messages[1].content[0].text.split("\n")[0]) as View;
    const d = s.forecast[0];
    const action = d.sun < d.wind ? "SOLAR" : "WIND";
    calls++;
    await route.fulfill({ json: { choices: [{ message: { content: JSON.stringify({ action }) } }] } });
  });
  await page.goto("/play/tide-grid");
  await start(page).click();
  await expect(frame(page).locator("#result")).toHaveAttribute("data-phase", "gameover", { timeout: 12000 });
  await expect(frame(page).locator("#result")).toContainText("停电");
  await expect(start(page)).toBeEnabled();
  expect(calls).toBe(3);
});
