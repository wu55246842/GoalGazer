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
  await page.getByLabel("连续托管").uncheck();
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
  await page.getByLabel("连续托管").uncheck();
  await page.getByRole("button", { name: "开始对战" }).click();
  await expect(status(page)).toContainText("第 1 回合暂停");
  await expect(page.getByText(/未选择有效操作/)).toHaveCount(2);
  await expect(page.getByText("untrusted-output")).toHaveCount(0);
  await expect(page.getByText("回合记录")).toHaveCount(0);
});

test("泡泡竞技场第 3 回合粉方截断，保留蓝方已选的 0 号操作，原局恢复", async ({ page }, info) => {
  const calls = [0, 0];
  const pinkStates: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(endpoint, async (r) => {
    const i = keys.indexOf(r.request().headers().authorization?.slice(7));
    const n = ++calls[i];
    const text = r.request().postDataJSON().messages[1].content;
    expect(text).toContain("JSON");
    expect(r.request().postDataJSON().max_tokens).toBe(
      i === 1 && n === 5 ? 4096 : i === 1 && n === 4 ? 2048 : 1024,
    );
    const state = JSON.parse(text.split("\n")[0]);
    expect(state.可选操作.every(([id]: [number]) => Number.isInteger(id))).toBe(true);
    if (i === 1 && n >= 3 && n <= 5) pinkStates.push(text.split("\n")[0]);
    if (i === 1 && (n === 3 || n === 4)) {
      return r.fulfill({
        json: {
          choices: [{ finish_reason: "length", message: { content: '{"action":"PLAY","move":2}' } }],
          usage: { total_tokens: 2000 },
        },
      });
    }
    if ((i === 0 && n > 3) || (i === 1 && n > 5))
      return r.fulfill({ status: 429, json: { error: { message: "retry-later" } } });
    const move = i === 0 ? [2, 2, 0][n - 1] : n === 1 ? 4 : n === 2 ? 0 : "2";
    await r.fulfill({
      json: {
        choices: [{ message: { content: JSON.stringify({ action: "PLAY", move }) } }],
        usage: { total_tokens: i === 1 ? 1210 : n === 3 ? 411 : 400 },
      },
    });
  });
  await page.goto("/battle");
  await fill(page, 0);
  await fill(page, 1);
  await page.getByLabel("连续托管").uncheck();
  await page.getByRole("button", { name: "开始对战" }).click();
  await expect(status(page)).toContainText("第 3 回合暂停 · 粉方调用失败", { timeout: 15000 });
  await expect(page.getByText(/回复仍被截断/)).toBeVisible();
  await expect(page.getByText("蓝方 · 1211 tokens")).toBeVisible();
  await expect(page.getByText("粉方 · 6420 tokens")).toBeVisible();
  await expect(page.getByText("#3", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/回合 2\/24/)).toBeVisible();
  expect(calls).toEqual([3, 4]);
  await page.screenshot({ path: info.outputPath("resume-bubble.png") });
  const extend = page.getByRole("checkbox", { name: /4096/ });
  await expect(extend).not.toBeChecked();
  await extend.check();
  await page.getByText("重试粉方并继续").click();
  await expect(page.getByText("#3", { exact: true })).toBeVisible();
  await expect(status(page)).toContainText("第 4 回合暂停");
  expect(calls).toEqual([4, 6]);
  expect(pinkStates).toHaveLength(3);
  expect(new Set(pinkStates).size).toBe(1);
  await expect(page.getByText("粉方 · 7630 tokens")).toBeVisible();
  await expect(page.getByText("重试双方并继续")).toBeVisible();
  await page.getByText("结束对局").click();
  await expect(status(page)).toHaveText("已手动停止");
  expect(errors).toEqual([]);
});

test("粉方密钥失效后可换平台继续，不显示原密钥或错误正文", async ({ page }) => {
  let blue = 0,
    pink = 0,
    changed = 0;
  await page.route(endpoint, async (r) => {
    const i = keys.indexOf(r.request().headers().authorization?.slice(7));
    if (i === 1) {
      pink++;
      return r.fulfill({ status: 401, json: { error: { message: "private-detail " + keys[1] } } });
    }
    blue++;
    await new Promise((resolve) => setTimeout(resolve, 100));
    return r.fulfill({ json: { choices: [{ message: { content: '{"action":"PLAY","move":1}' } }] } });
  });
  await page.route("https://api.deepseek.com/v1/chat/completions", async (r) => {
    expect(r.request().headers().authorization).toBe("Bearer replacement-test-key");
    changed++;
    return r.fulfill({ json: { choices: [{ message: { content: '{"action":"PLAY","move":0}' } }] } });
  });
  await page.goto("/battle");
  await page.getByRole("button", { name: /光轨对决/ }).click();
  await fill(page, 0);
  await fill(page, 1);
  await page.getByLabel("连续托管").uncheck();
  await page.getByRole("button", { name: "开始对战" }).click();
  await expect(page.getByText(/HTTP 401/)).toBeVisible();
  await expect(page.getByText(/private-detail/)).toHaveCount(0);
  await page.getByText("修改粉方配置").click();
  await expect(keyFields(page)).toHaveValue("");
  await page.getByLabel("粉方模型平台").selectOption("deepseek");
  await keyFields(page).fill(keys[0]);
  await expect(page.getByText("重试粉方并继续")).toBeDisabled();
  await keyFields(page).fill("replacement-test-key");
  await page.getByText("重试粉方并继续").click();
  await expect(status(page)).toHaveText("对局结束 · 蓝方获胜", { timeout: 10000 });
  expect([blue, pink, changed]).toEqual([4, 1, 4]);
  await noStorage(page);
});

test("好友房保留双方已锁定的操作，恢复时只请求出错端", async ({ browser, baseURL }) => {
  test.skip(process.env.DUEL_RTC !== "1", "需要访问公共 PeerJS 信令服务");
  const host = await browser.newPage({ baseURL });
  const guest = await browser.newPage({ baseURL });
  try {
    const a = await mock(host, "trails", [0]);
    const b = await mock(guest, "trails", [1]);
    let pinkCalls = 0;
    await guest.route(endpoint, (r) =>
      ++pinkCalls === 2
        ? r.fulfill({ status: 429, json: { error: { message: "secret-response" } } })
        : r.fallback(),
    );
    await host.goto("/battle");
    await host.getByRole("button", { name: /光轨对决/ }).click();
    await host.getByText("创建好友房").click();
    await guest.goto(await host.getByLabel("邀请链接").inputValue({ timeout: 15000 }));
    await guest.getByText("加入好友房").click();
    await expect(status(host)).toHaveText("双方已连接", { timeout: 15000 });
    await fill(host, 0);
    await fill(guest, 1, 0);
    await host.getByText("确认准备").click();
    await guest.getByLabel("连续托管").uncheck();
    await guest.getByText("确认准备").click();
    await expect(guest.getByText(/HTTP 429/)).toBeVisible();
    await expect(status(host)).toContainText("等待恢复");
    await expect(host.getByText(/HTTP 429|secret-response/)).toHaveCount(0);
    await expect.poll(() => a.calls[0]).toBe(2);
    await guest.getByText("重试粉方并继续").click();
    for (const p of [host, guest])
      await expect(status(p)).toHaveText("对局结束 · 蓝方获胜", { timeout: 12000 });
    expect(a.calls).toEqual([4, 0]);
    expect(b.calls).toEqual([0, 4]);
    expect(pinkCalls).toBe(5);
  } finally {
    await Promise.all([host.close(), guest.close()]);
  }
});
