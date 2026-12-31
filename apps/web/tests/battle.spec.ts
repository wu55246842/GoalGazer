import { test, expect, type Page } from "@playwright/test";
import { games, duelIds, type GameID } from "../lib/duel-catalog";
test.describe.configure({ mode: "parallel" });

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
    calls[i]++;
    const body = req.postDataJSON();
    expect(body.messages.map((m: { content: string }) => m.content).join("").length).toBeLessThan(180);
    expect(body.max_tokens).toBeLessThanOrEqual(128);
    await route.fulfill({
      json: {
        model: body.model,
        choices: [{ message: { content: String(i === 0 ? 2 : 0) }, finish_reason: "stop" }],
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

for (const id of ["ronin", "oracle", "archipelago", "skykeep", "kite", "hoops"] as const) {
  test("完整双模型对战 · " + id, async ({ page }) => {
    test.setTimeout(105000);
    const { calls, leaks } = await mock(page, id);
    await page.goto("/zh/battle/" + id);
    await expect(status(page)).toHaveText("等待开局", { timeout: 18000 });
    await fill(page, 0);
    await fill(page, 1);
    await page.getByRole("button", { name: "开始对战" }).click();
    await expect(status(page)).toHaveText(/^对局结束 · (蓝方|粉方)获胜$/, { timeout: 80000 });
    expect(Math.min(...calls)).toBeGreaterThan(0);
    expect(leaks).toEqual([]);
  });
}

for (const id of duelIds) {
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
    // Both validated opening commands must reach the simulation before the clock runs.
    await start.click();
    await expect(status(page)).toHaveText("实时竞赛中");
    await expect(page.getByText("采用" + games[id].tactics[2])).toBeVisible();
    await expect(page.locator("time")).not.toHaveText("00:00", { timeout: 3500 });
    await expect(page.getByText("模型指挥")).toHaveCount(2);
    await expect(page.getByText(/#1 · \d+ ms · \+17 tokens/)).toHaveCount(2);
    expect(calls).toEqual([1, 1]);
    await page.screenshot({ path: info.outputPath(id + "-race.png") });
    await page.getByRole("button", { name: "结束对局" }).click();
    await expect(status(page)).toHaveText("已手动停止");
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
  await expect(status(page)).toContainText("未开赛");
  await expect(page.getByText(/请求失败 · 未就绪/).first()).toBeVisible();
  await expect(page.locator("time")).toHaveText("00:00");
  await expect(page.getByText("模型指挥")).toHaveCount(0);
  expect(proxy).toBe(0);
});

for (const id of duelIds)
  test("好友房两端各自授权、独立调用并同步结算 · " + id, async ({ browser, baseURL }) => {
    test.skip(process.env.DUEL_RTC !== "1", "需要访问公共 PeerJS 信令服务");
    test.setTimeout(160000);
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
      for (const p of pages) await expect(status(p)).toHaveText("实时竞赛中");
      for (const p of pages) await expect(p.locator("time")).not.toHaveText("00:00");
      await expect(status(host)).toHaveText(/^对局结束 · (蓝方|粉方)获胜$/, { timeout: 125000 });
      await expect(status(guest)).toHaveText(await status(host).innerText(), { timeout: 8000 });
      await expect(guest.locator("section").first().locator("div").first()).toHaveText(
        (await host.locator("section").first().locator("div").first().textContent())!,
      );
      for (const [i, p] of pages.entries()) {
        expect(mocks[i].calls[i]).toBeGreaterThan(0);
        if (id === "bubble") expect(mocks[i].calls[i]).toBeGreaterThan(6);
        await expect(p.getByText(/比分不再同步|与好友失去同步/)).toHaveCount(0);
        await noStorage(p);
        const wire = await p.evaluate(() => JSON.stringify((window as any).wire));
        expect(wire).toContain(i ? "plan" : "tick");
        for (const k of [...keys, ...models, "messages", "token", "choices"]) expect(wire).not.toContain(k);
      }
      expect(mocks[0].leaks.concat(mocks[1].leaks)).toEqual([]);
      expect(mocks[0].calls[1] + mocks[1].calls[0]).toBe(0);
    } finally {
      await Promise.all(pages.map((p) => p.close()));
    }
  });

test("好友离线时本地续赛并停止后续模型请求", async ({ browser, baseURL }) => {
  test.skip(process.env.DUEL_RTC !== "1", "需要 PeerJS");
  const host = await browser.newPage({ baseURL }),
    guest = await browser.newPage({ baseURL });
  try {
    const a = await mock(host, "hockey", [0]);
    await mock(guest, "hockey", [1]);
    await host.goto("/battle/hockey");
    await host.getByText("创建好友房").click();
    await guest.addInitScript(() => {
      const original = RTCDataChannel.prototype.send;
      RTCDataChannel.prototype.send = function (packet: any) {
        (window as any).rtc = this;
        original.call(this, packet);
      };
    });
    await guest.goto(await host.getByLabel("邀请链接").inputValue({ timeout: 15000 }));
    await guest.getByText("加入好友房").click();
    await expect(status(host)).toHaveText("双方已连接", { timeout: 15000 });
    await fill(host, 0);
    await fill(guest, 1, 0);
    await host.getByText("确认准备").click();
    await guest.getByText("确认准备").click();
    await expect(host.locator("time")).not.toHaveText("00:00");
    // Drop the transport, not the UI stop button.
    await guest.evaluate(() => (window as any).rtc.close());
    await expect(status(host)).toHaveText(/本地续赛/, { timeout: 10000 });
    const time = await host.locator("time").innerText();
    await expect(host.locator("time")).not.toHaveText(time);
    await expect(host.locator("time")).toHaveText(/00:0[6-9]/, { timeout: 9000 });
    expect(a.calls).toEqual([1, 0]);
    await host.getByText("结束对局").click();
  } finally {
    await host.close();
    if (!guest.isClosed()) await guest.close();
  }
});
