import { test, expect } from "@playwright/test";

test("对战配置 · 分别保存、跨游戏回填、修改及清除，恢复时不发请求", async ({ page }) => {
  const requests: string[] = [];
  const blue = "test-blue-secret",
    pink = "test-pink-secret";
  page.on("request", (req) => {
    const raw = req.url() + JSON.stringify(req.headers()) + req.postData();
    if (raw.includes(blue) || raw.includes(pink) || req.url().includes("/chat/completions"))
      requests.push(req.url());
  });
  await page.goto("/battle/bubble");
  const slots = page.locator("fieldset");
  const a = slots.first(),
    b = slots.last();
  const pass = "input[type=password]",
    model = 'input[id$="-model"]';
  await a.locator("select").selectOption("deepseek");
  await a.locator(model).fill("deepseek-flash");
  await a.locator(pass).fill(blue);
  await b.locator("select").selectOption("custom");
  await b.locator('select[id$="-protocol"]').selectOption("responses");
  await b.locator("input[type=url]").fill("https://example.org/v1");
  await b.locator(model).fill("example/pink");
  await b.locator(pass).fill(pink);
  for (const slot of [a, b]) {
    await slot.getByText("保存到本机", { exact: true }).click();
    await expect(slot.getByText("已保存到本机")).toBeVisible();
  }
  await page.goto("/battle/orbit");
  await expect(a.locator(pass)).toHaveValue(blue);
  await expect(a.locator("select")).toHaveValue("deepseek");
  await expect(a.locator(model)).toHaveValue("deepseek-flash");
  await expect(b.locator(pass)).toHaveValue(pink);
  await expect(b.locator(model)).toHaveValue("example/pink");
  await expect(b.locator('select[id$="-protocol"]')).toHaveValue("responses");
  await expect(b.locator("input[type=url]")).toHaveValue("https://example.org/v1");
  await a.locator(model).fill("new-model");
  await a.getByText("更新本机配置").click();
  await expect(a.getByText("已保存到本机")).toBeVisible();
  await b.locator("input[type=url]").fill("https://example.net/v1");
  await expect(b.locator(pass)).toHaveValue("");
  await b.getByText("清除本机配置").click();
  await expect(b.locator('select[id$="-platform"]')).toHaveValue("openrouter");
  await page.reload();
  await expect(a.locator(model)).toHaveValue("new-model");
  await expect(a.locator(pass)).toHaveValue(blue);
  await expect(b.locator(pass)).toHaveValue("");
  await a.getByText("清除本机配置").click();
  await expect(a.locator(pass)).toHaveValue("");
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("等待开局");
  await expect(a.locator(pass)).toHaveValue("");
  expect(requests).toEqual([]);
  const raw = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, location.href]));
  expect(raw).not.toContain(blue);
  expect(raw).not.toContain(pink);
});

test("未选择保存时刷新即清空，好友房配置独立于同屏", async ({ page }) => {
  await page.goto("/battle");
  const password = page.locator("input[type=password]").first();
  await password.fill("mock-unsaved");
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("等待开局");
  await expect(password).toHaveValue("");
  await page.getByText("创建好友房").click();
  await expect(page.locator("fieldset")).toHaveCount(1);
  await password.fill("mock-online");
  await page.getByText("保存到本机", { exact: true }).click();
  await expect(page.getByText("已保存到本机")).toBeVisible();
  await page.getByRole("button", { name: "返回同屏", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("等待开局");
  await expect(password).toHaveValue("");
  await page.getByText("创建好友房").click();
  await expect(password).toHaveValue("mock-online");
  await page.getByText("清除本机配置").click();
  await expect(password).toHaveValue("");
});
