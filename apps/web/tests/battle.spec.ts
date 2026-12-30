import { test, expect, type Page } from "@playwright/test";
import { games, GameID } from "../lib/duel";

const keys = ["fake-duel-blue-123", "fake-duel-pink-456"];
const models = ["test/blue", "test/pink"];
const endpoint = "https://openrouter.ai/api/v1/chat/completions";
const keyFields = (page: Page) => page.locator("input[type=password]");
const status = (page: Page) => page.getByRole("status");

async function mock(page: Page, game: GameID, expected: number[] = [0, 1]) {
  const calls = [0, 0];
  const leaks: string[] = [];
  page.on("request", (req) => {
    if (req.url() === endpoint) return;
    const data = req.url() + JSON.stringify(req.headers()) + (req.postData() || "");
    if (keys.some((k) => data.includes(k)) || req.url().includes("/api/openrouter")) leaks.push(req.url());
  });
  await page.route(endpoint, async (route) => {
    const req = route.request();
    const i = keys.indexOf(req.headers().authorization?.slice(7));
    expect(expected).toContain(i);
    expect(req.postDataJSON().model).toBe(models[i]);
    expect(req.postData()).not.toContain(keys[0]);
    expect(req.postData()).not.toContain(keys[1]);
    const turn = calls[i]++;
    const move =
      game === "trails"
        ? i === 0
          ? 1
          : 0
        : game === "orbit"
          ? 16
          : game === "bubble"
            ? turn
              ? 4
              : i
                ? 8
                : 6
            : 1;
    await route.fulfill({
      json: {
        choices: [{ message: { content: JSON.stringify({ action: "PLAY", move }) } }],
        usage: { total_tokens: 17 },
      },
    });
  });
  return { calls, leaks };
}

async function fill(page: Page, index: number, field = index) {
  await keyFields(page).nth(field).fill(keys[index]);
  await page.locator('input[id$="-model"]').nth(field).fill(models[index]);
}

async function noStorage(page: Page) {
  const data = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, location.href]));
  for (const key of keys) expect(data).not.toContain(key);
}

for (const id of Object.keys(games) as GameID[]) {
  test("同屏两把密钥 · " + id, async ({ page }, info) => {
    const { calls, leaks } = await mock(page, id);
    await page.goto("/battle");
    await page.getByRole("button", { name: new RegExp(games[id].name) }).click();
    await expect(status(page)).toHaveText("等待开局", { timeout: 18000 });
    const start = page.getByRole("button", { name: "开始对战" });
    await fill(page, 0);
    await expect(start).toBeDisabled();
    await keyFields(page).nth(1).fill(keys[0]);
    await expect(start).toBeDisabled();
    await fill(page, 1);
    await page.screenshot({ path: info.outputPath(id + ".png"), fullPage: true });
    await start.click();
    await expect(page.getByText("#2", { exact: true })).toBeVisible({ timeout: 9000 });
    if (id === "trails" || id === "bubble") {
      await expect(status(page)).toHaveText(id === "trails" ? "对局结束 · 蓝方获胜" : "对局结束 · 平局");
      expect(calls).toEqual([4, 4]);
    } else {
      await page.getByRole("button", { name: "结束对局" }).click();
      await expect(status(page)).toHaveText("已手动停止");
    }
    await expect(keyFields(page)).toHaveCount(0);
    await noStorage(page);
    expect(leaks).toEqual([]);
  });
}

test("对战直连失败不走站内代理，手机布局可用", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let proxy = 0;
  await page.route("**/api/openrouter", (r) => {
    proxy++;
    return r.abort();
  });
  await page.route(endpoint, (r) => r.abort());
  await page.goto("/");
  await page.getByRole("link", { name: /双人 AI 对战/ }).click();
  await expect(status(page)).toHaveText("等待开局", { timeout: 18000 });
  await fill(page, 0);
  await fill(page, 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.evaluate(() => window.scrollTo(0, 0));
  const canvas = page.frameLocator("iframe").locator("canvas");
  await expect.poll(async () => (await canvas.boundingBox())?.width).toBeGreaterThan(320);
  await expect(canvas).toBeInViewport();
  await canvas.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await page.screenshot({ path: info.outputPath("mobile.png") });
  await page.getByRole("button", { name: "开始对战" }).click();
  await expect(status(page)).toContainText("调用失败");
  expect(proxy).toBe(0);
});

for (const id of Object.keys(games) as GameID[])
  test("好友房两端各自授权、独立调用并同步结算 · " + id, async ({ browser, baseURL }) => {
    test.skip(process.env.DUEL_RTC !== "1", "需要访问公共 PeerJS 信令服务");
    const pages = await Promise.all([browser.newPage({ baseURL }), browser.newPage({ baseURL })]);
    const [host, guest] = pages;
    try {
      const mocks = await Promise.all(pages.map((p, i) => mock(p, id, [i])));
      for (const p of pages) {
        await p.addInitScript(() => {
          const original = RTCDataChannel.prototype.send;
          (window as any).wire = [];
          RTCDataChannel.prototype.send = function (value: any) {
            (window as any).wire.push(typeof value === "string" ? value : new TextDecoder().decode(value));
            original.call(this, value);
          };
        });
      }
      await host.goto("/battle");
      await host.getByRole("button", { name: new RegExp(games[id].name) }).click();
      await host.getByText("创建好友房").click();
      const link = host.getByLabel("邀请链接");
      await expect(link).toBeVisible({ timeout: 15000 });
      await guest.goto(await link.inputValue());
      await guest.getByText("加入好友房").click();
      for (const p of pages) await expect(status(p)).toHaveText("双方已连接", { timeout: 18000 });
      await fill(host, 0);
      await host.getByText("确认准备").click();
      await expect(status(guest)).toHaveText("对方已就绪");
      expect(mocks[0].calls).toEqual([0, 0]);
      await fill(guest, 1, 0);
      await guest.getByText("确认准备").click();
      if (id === "orbit" || id === "hockey") {
        for (const p of pages) await expect(p.getByText("#2", { exact: true })).toBeVisible();
        await host.getByText("结束对局").click();
        await expect(status(guest)).toContainText(/对方已结束|对方已离线/);
      } else {
        for (const p of pages)
          await expect(status(p)).toHaveText(id === "trails" ? "对局结束 · 蓝方获胜" : "对局结束 · 平局", {
            timeout: 10000,
          });
      }
      for (const p of pages) {
        await noStorage(p);
        const wire = await p.evaluate(() => JSON.stringify((window as any).wire));
        expect(wire).toContain("lock");
        expect(wire).toContain("show");
        for (const k of [...keys, ...models]) expect(wire).not.toContain(k);
      }
      expect(mocks[0].leaks.concat(mocks[1].leaks)).toEqual([]);
      expect(mocks[0].calls[1] + mocks[1].calls[0]).toBe(0);
      if (id === "trails" || id === "bubble") expect(mocks.map((m, i) => m.calls[i])).toEqual([4, 4]);
    } finally {
      await Promise.all(pages.map((p) => p.close()));
    }
  });

test("24 回合上限自动停止，同屏不会继续扣费", async ({ page }) => {
  const { calls } = await mock(page, "hockey");
  await page.goto("/battle");
  await page.getByRole("button", { name: /气垫球/ }).click();
  await page.route(endpoint, async (route) => {
    const i = keys.indexOf(route.request().headers().authorization?.slice(7));
    calls[i]++;
    await route.fulfill({ json: { choices: [{ message: { content: '{"action":"PLAY","move":0}' } }] } });
  });
  await fill(page, 0);
  await fill(page, 1);
  await page.getByRole("button", { name: "开始对战" }).click();
  await expect(status(page)).toContainText("达到回合上限", { timeout: 28000 });
  await expect(keyFields(page)).toHaveCount(0);
  expect(calls).toEqual([24, 24]);
});

test("拒绝越界动作，不渲染模型附加文本", async ({ page }) => {
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        choices: [
          {
            message: { content: JSON.stringify({ action: "PLAY", move: 999, reasoning: "untrusted-output" }) },
          },
        ],
      },
    }),
  );
  await page.goto("/battle");
  await page.getByRole("button", { name: /光轨对决/ }).click();
  await fill(page, 0);
  await fill(page, 1);
  await page.getByRole("button", { name: "开始对战" }).click();
  await expect(status(page)).toContainText("未选择有效操作");
  await expect(page.getByText("untrusted-output")).toHaveCount(0);
  await expect(page.getByText("回合记录")).toHaveCount(0);
});
