import { test, expect } from "@playwright/test";
const router = "https://openrouter.ai/api/v1/chat/completions";
const deep = "https://api.deepseek.com/v1/chat/completions";
test("实时竞赛 · 双方接口异常时持续计时，无越界动作或重试风暴", async ({ page }) => {
  let blue = 0,
    pink = 0;
  await page.route(router, (r) => {
    blue++;
    return r.fulfill({
      json: {
        choices: [
          {
            finish_reason: blue === 2 ? "length" : "stop",
            message: { content: blue === 1 ? "1" : "999 private-output" },
          },
        ],
        usage: { total_tokens: 44 },
      },
    });
  });
  await page.route(deep, (r) => {
    pink++;
    const body = r.request().postDataJSON();
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.max_tokens).toBe(16);
    if (pink === 1)
      return r.fulfill({
        json: {
          choices: [{ finish_reason: "stop", message: { content: "3" } }],
          usage: { total_tokens: 22 },
        },
      });
    return r.fulfill({ status: 401, json: { error: { message: "private-output" } } });
  });
  await page.goto("/battle/trails");
  const fields = page.locator("fieldset");
  await fields.nth(1).locator("select").selectOption("deepseek");
  for (let i = 0; i < 2; i++)
    await fields
      .nth(i)
      .locator("input[type=password]")
      .fill("mock-continuous-" + i);
  await page.getByText("开始对战").click();
  await expect(page.getByText(/输出截断 · 沿用指令/).first()).toBeVisible({ timeout: 12000 });
  await expect(page.getByText(/401 · 停用接口，沿用指令/).first()).toBeVisible();
  await expect(page.getByText(/2.*有效 1.*88 tokens/)).toBeVisible();
  await expect(page.getByLabel("蓝方指挥台")).toContainText("切断路线");
  await expect(page.getByLabel("粉方指挥台")).toContainText("靠右巡航");
  await expect(page.getByText(/private-output/)).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  await page.getByText("结束对局").click();
  expect([blue, pink]).toEqual([2, 2]);
});

test("实时竞赛 · 一方请求挂起，另一方继续多次决策，全局不超过六次", async ({ page }) => {
  let blue = 0,
    pink = 0;
  await page.route(router, (r) => {
    if (r.request().headers().authorization.endsWith("pink")) {
      pink++;
      if (pink === 1)
        return r.fulfill({
          json: {
            choices: [{ finish_reason: "stop", message: { content: "0" } }],
            usage: { total_tokens: 11 },
          },
        });
      return;
    }
    blue++;
    return r.fulfill({
      json: { choices: [{ finish_reason: "stop", message: { content: "2" } }], usage: { total_tokens: 11 } },
    });
  });
  await page.goto("/battle/bubble");
  for (const [i, name] of ["blue", "pink"].entries())
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("mock-" + name);
  await page.getByText("开始对战").click();
  await expect(page.getByText(/响应超时 · 沿用指令/).first()).toBeVisible({ timeout: 16000 });
  await expect.poll(() => blue, { timeout: 5000 }).toBe(3);
  expect(pink).toBe(2);
  await expect(page.getByRole("status")).toHaveText(/^(对局结束|时间到) · /, { timeout: 41000 });
  expect(blue).toBeGreaterThan(2);
  expect(blue).toBeLessThanOrEqual(6);
  expect(pink).toBeLessThan(blue);
});
test("连续托管 · 单人接口不可用时各引擎用本地操作，仍可手动暂停", async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    if (window === top)
      localStorage.setItem(
        "ai_arcade_openrouter_config_v1",
        JSON.stringify({ apiKey: "mock-solo-continuous" }),
      );
  });
  await page.route(router, (r) =>
    r.fulfill({ status: 403, json: { error: { message: "should-not-show" } } }),
  );
  await page.route("**/api/openrouter", (r) => r.abort());
  for (const id of [
    "star-route",
    "princeton-td",
    "cordon-fps",
    "top-shooter",
    "classic-snake",
    "brick-breaker",
    "emoji-minesweeper",
    "sudokuflow",
    "four-in-row",
  ]) {
    await page.goto("/play/" + id, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "启动 AI 自动游玩" }).click();
    await expect(page.getByText(/本地决策 · HTTP 403/).first(), id).toBeVisible();
    await expect(page.getByText("should-not-show")).toHaveCount(0);
    await page.getByRole("button", { name: "暂停 AI 托管" }).click();
    await expect(page.getByRole("button", { name: "暂停 AI 托管" })).toHaveCount(0);
  }
});
