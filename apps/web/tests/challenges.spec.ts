import { test, expect, type Page } from "@playwright/test";

const ids = ["star-route", "glow-garden", "forge-duel"] as const;
const api = "https://openrouter.ai/api/v1/chat/completions";
const frame = (page: Page) => page.frameLocator("iframe");
const start = (page: Page) => page.getByRole("button", { name: "启动 AI 自动游玩" });

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.**/**", (route) => route.abort());
  await page.route("https://openrouter.ai/**", (route) => route.abort());
  await page.route("**/api/openrouter", (route) => route.abort());
  await page.addInitScript(() => {
    if (window === top)
      localStorage.setItem(
        "ai_arcade_openrouter_config_v1",
        JSON.stringify({
          apiKey: "mock-for-playwright",
          visionEnabled: true,
        }),
      );
  });
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("回合挑战入口与移动端布局", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("共 8 大类型 · 48 款游戏")).toBeVisible();
  await page.locator('main a[href="/zh/category/turn-based"]').click();
  for (const id of ids) {
    await page.locator('a[href="/zh/play/' + id + '"]').last().click();
    await expect(start(page)).toBeEnabled();
    await expect(frame(page).getByRole("button", { name: "启动 AI" })).toBeVisible();
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(id + "-mobile.png") });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const child = page.frames().find((f) => f.parentFrame())!;
    expect(
      await child.evaluate(() => document.documentElement.scrollHeight - innerHeight),
    ).toBeLessThanOrEqual(1);
    await page.getByRole("link", { name: "返回回合挑战" }).click();
  }
});

// Solve from the same player-visible state that the model receives.
function lightPlan(dark: string[], cells: string[]) {
  for (const a of cells)
    for (const b of cells)
      for (const c of cells)
        for (const d of cells) {
          const taps = [a, b, c, d];
          if (new Set(taps).size < 4) continue;
          const lit = cells.every((cell) => {
            const flips = taps.filter(
              (tap) =>
                Math.abs(tap.charCodeAt(0) - cell.charCodeAt(0)) +
                  Math.abs(Number(tap[1]) - Number(cell[1])) <=
                1,
            );
            return flips.length % 2 === Number(dark.includes(cell));
          });
          if (lit) return taps;
        }
  throw new Error("Unsolvable garden");
}

for (const id of ids) {
  test(id + " 可从初始状态自动取得胜利并重置", async ({ page }, info) => {
    let plan: string[] = [];
    let calls = 0;
    await page.route(api, async (route) => {
      const messages = route.request().postDataJSON().messages;
      const content = messages[1].content;
      expect(content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/);
      const state = JSON.parse(content[0].text.split("\n")[0]);
      const legal = state.legalMoves as { action: string; to?: string; cell?: string }[];
      if (!calls) {
        if (id === "star-route") plan = state.beacons.includes("B") ? [..."BEFHI"] : [..."CEHI"];
        if (id === "glow-garden")
          plan = lightPlan(
            state.dark,
            legal.map((m) => m.cell!),
          );
        if (id === "forge-duel") {
          const order = state.incoming === 4 ? "PGCGPGCGC" : "GPGCPGCGC";
          plan = [...order].map((a) => (a === "P" ? "PULSE" : a === "C" ? "CANNON" : "GUARD"));
        }
      }
      const move = legal.find((m) => (m.to ?? m.cell ?? m.action) === plan[calls]);
      expect(move).toBeTruthy();
      calls++;
      await route.fulfill({
        json: {
          choices: [
            {
              message: {
                content: JSON.stringify({ ...move, reasoning: "测试回合 " + calls }),
              },
            },
          ],
          usage: { total_tokens: 14 },
        },
      });
    });
    await page.goto("/play/" + id);
    await expect(start(page)).toBeEnabled();
    await expect(frame(page).locator("canvas")).toBeVisible();
    await page.screenshot({ path: info.outputPath(id + ".png"), fullPage: true });
    await start(page).click();
    await expect(frame(page).locator("#result")).toHaveAttribute("data-phase", "victory", { timeout: 30000 });
    await expect(start(page)).toBeEnabled();
    expect(calls).toBe(plan.length);
    await expect(page.getByText("测试回合 " + calls, { exact: true })).toBeVisible();
    await page.getByTitle("重置对局").click();
    await expect(frame(page).locator("#result")).toHaveAttribute("data-phase", "idle");
    await expect(page.getByText("暂无 AI 决策记录")).toBeVisible();
  });
}

test("非法跃迁会暂停，继续后燃料耗尽正常结算", async ({ page }) => {
  let calls = 0;
  await page.route(api, async (route) => {
    const state = JSON.parse(route.request().postDataJSON().messages[1].content[0].text.split("\n")[0]);
    const to = calls === 0 ? "I" : state.location === "A" ? "C" : "A";
    calls++;
    await route.fulfill({
      json: { choices: [{ message: { content: JSON.stringify({ action: "JUMP", to }) } }] },
    });
  });
  await page.goto("/play/star-route");
  await page.getByLabel("连续托管").uncheck();
  await start(page).click();
  await expect(page.getByText(/动作不在可选列表/).first()).toBeVisible();
  await expect(frame(page).locator("section")).toContainText("12/12");
  await page.getByRole("button", { name: "继续 AI 托管" }).click();
  await expect(frame(page).locator("#result")).toHaveAttribute("data-phase", "gameover", { timeout: 15000 });
  expect(calls).toBe(5);
});
