import { test, expect } from "@playwright/test";
const router = "https://openrouter.ai/api/v1/chat/completions";
const deep = "https://api.deepseek.com/v1/chat/completions";
const reply = (move: number) => ({
  choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ move }) } }],
  usage: { total_tokens: 11 },
});
const cut = {
  choices: [{ finish_reason: "length", message: { content: '{"move":999}' } }],
  usage: { total_tokens: 44 },
};
test("连续托管 · 泡泡竞技场粉方第12和21回合截断，仍然完成24回合", async ({ page }) => {
  let blue = 0,
    pink = 0;
  await page.route(router, (r) => {
    blue++;
    return r.fulfill({ json: reply(4) });
  });
  await page.route(deep, (r) => {
    const body = r.request().postDataJSON();
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.max_tokens).toBe(128);
    expect(body.messages[1].content).toContain("可选:");
    pink++;
    return r.fulfill({ json: pink === 12 || pink === 21 ? cut : reply(4) });
  });
  await page.goto("/battle/bubble");
  const fields = page.locator("fieldset");
  await fields.nth(1).locator("select").selectOption("deepseek");
  for (let i = 0; i < 2; i++)
    await fields
      .nth(i)
      .locator("input[type=password]")
      .fill("mock-continuous-" + i);
  await expect(page.getByLabel("连续托管")).toBeChecked();
  await page.getByText("开始对战").click();
  await expect(page.getByRole("status")).toContainText("达到回合上限", { timeout: 26000 });
  expect([blue, pink]).toEqual([24, 24]);
  await expect(page.getByText(/粉方本地决策 2 次 · 最近 #21 回复截断/)).toBeVisible();
  await expect(page.getByText("粉方 · 330 tokens")).toBeVisible();
  await expect(page.getByText("蓝方 · 264 tokens")).toBeVisible();
  for (const n of [12, 21])
    await expect(page.getByText("#" + n, { exact: true }).locator("..")).toContainText("本地");
});
test("连续托管 · 超时、密钥错误和非法动作不会挂起，手动停止仍生效", async ({ page }) => {
  let blue = 0,
    pink = 0;
  let release!: () => void;
  const resume = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(router, async (r) => {
    if (r.request().headers().authorization.endsWith("blue")) {
      if (++blue === 1) return;
      if (blue === 2) await resume;
      return r.fulfill({ json: reply(999) });
    }
    pink++;
    return r.fulfill({ status: 401, json: { error: { message: "do-not-show" } } });
  });
  await page.goto("/battle/hockey");
  for (const [i, s] of ["blue", "pink"].entries())
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("mock-" + s);
  await page.getByText("开始对战").click();
  await expect(page.getByText(/蓝方本地决策 1 次 · 最近 #1 超时/)).toBeVisible({ timeout: 9000 });
  release();
  await expect(page.getByText("#3", { exact: true })).toBeVisible();
  await expect(page.getByText(/粉方本地决策 .*401/)).toBeVisible();
  await expect(page.getByText("#2", { exact: true }).locator("..")).toContainText("本地");
  await expect(page.getByText("do-not-show")).toHaveCount(0);
  await page.getByText("结束对局").click();
  await expect(page.getByRole("status")).toHaveText("已手动停止");
  expect([blue, pink]).toEqual([2, 1]);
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
  await page.route(router, (r) => r.fulfill({ status: 403, json: { error: { message: "should-not-show" } } }));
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
