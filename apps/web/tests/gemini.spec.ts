import { test, expect } from "@playwright/test";
import { parseCommands } from "../lib/duel";
import { GeminiBudget, bubbleSituation, continuation } from "../lib/bubble-plans";
import { fastRouterEffort } from "../lib/platforms";

const endpoint = "https://openrouter.ai/api/v1/chat/completions";
test("回填模型沿用适配的最低推理强度，未知模型不猜测", () => {
  expect(fastRouterEffort("google/gemini-3.8-flash:nitro")).toBe("low");
  expect(fastRouterEffort("google/gemini-3.5-flash")).toBe("minimal");
  expect(fastRouterEffort("google/gemini-3-flash-preview")).toBe("none");
  expect(fastRouterEffort("~google/gemini-pro-latest")).toBe("low");
  expect(fastRouterEffort("google/gemini-unknown")).toBeNull();
});
test("只采用完整的三字母或数组指令，旧指令仍可用，其他游戏不接收新增编号", () => {
  expect(parseCommands("[4, 5]", "bubble", true)).toEqual([4, 5]);
  expect(parseCommands("4", "bubble")).toEqual([4]);
  for (const text of [
    "[3,",
    "[1,2",
    "1",
    "BT",
    "B?T",
    "THCL",
    "BTL extra",
    "[2,3,4,5]",
    "[0,6]",
    "分析 [5,4]",
    "[5,4] 还有",
  ])
    expect(parseCommands(text, "bubble", true)).toBeNull();
  expect(parseCommands("BTH", "bubble", true)).toEqual([0, 4, 2]);
  expect(parseCommands("T,T,C", "bubble")).toEqual([4, 4, 5]);
  expect(parseCommands("dlc", "bubble")).toEqual([3, 1, 5]);
  for (const text of ["BTC", "4", '{"plan":"5"}', "[1,2]"]) expect(parseCommands(text, "orbit")).toBeNull();
});

test("回填 Gemini 低推理 · 按席位调节截断预算，双招独立执行且无重复计费", async ({ page }) => {
  const limits: number[] = [];
  let pink = 0;
  await page.route(endpoint, (r) => {
    const b = r.request().postDataJSON();
    const blue = b.model === "google/gemini-3.8-flash";
    if (blue) {
      limits.push(b.max_tokens);
      expect(b.reasoning).toEqual({ effort: "low" });
      expect(b.provider).toMatchObject({ require_parameters: true });
      expect(b.response_format).toBeUndefined();
      expect(b.messages[0].content).toContain("3 different letters");
      expect(b.messages[1].content).toContain("loot");
      expect(b.messages.map((m: { content: string }) => m.content).join("").length).toBeLessThan(180);
    } else pink++;
    const cut = blue && limits.length === 1;
    return r.fulfill({
      json: {
        model: r.request().postDataJSON().model,
        choices: [
          {
            finish_reason: cut ? "length" : "stop",
            message: { content: cut ? "[3," : blue ? "[0,4]" : "[3,5]", reasoning: "private-1" },
          },
        ],
        usage: {
          prompt_tokens: 62,
          completion_tokens: cut ? 160 : 24,
          total_tokens: cut ? 222 : 86,
          completion_tokens_details: { reasoning_tokens: cut ? 157 : 18 },
        },
      },
    });
  });
  await page.goto("/battle/bubble");
  const seats = page.locator("fieldset");
  for (const [i, id] of ["google/gemini-3.8-flash", "test/pink"].entries()) {
    const field = seats.nth(i);
    await field.locator('input[id$="-model"]').fill(id);
    await field.locator("input[type=password]").fill("test-bubble-" + i);
    await field.getByText("保存到本机", { exact: true }).click();
    await expect(field.getByText("已保存到本机")).toBeVisible();
  }
  await page.reload();
  await page.getByText("开始对战").click();
  await expect(page.getByText("输出截断 · 重试首条")).toBeVisible();
  await expect(page.getByText("输入 62 · 输出 24（含推理 18）")).toHaveCount(2);
  await expect(page.getByText("private-1")).toHaveCount(0);
  await expect(page.getByLabel("蓝方指挥台")).toContainText("卡位封路", { timeout: 11000 });
  await expect(page.getByLabel("粉方指挥台")).toContainText("抢占中心");
  await expect(page.getByLabel("蓝方指挥台")).toContainText("有效 1 · 308 tokens");
  expect(limits).toEqual([256, 320]);
  expect(pink).toBe(1);
  await expect.poll(() => limits, { timeout: 10000 }).toEqual([256, 320, 320]);
  await expect(page.getByLabel("蓝方指挥台")).toContainText("有效 2 · 394 tokens");
  await page.getByText("结束对局").click();
});

test("重放上局推理消耗，截断留余量、峰值过期、双方不串用预算", () => {
  const a = new GeminiBudget(),
    b = new GeminiBudget();
  expect(a.limit("low")).toBe(256);
  const sizes: number[] = [];
  for (const [completion, reasoning, clipped] of [
    [156, 152, true],
    [131, 125, false],
    [156, 149, true],
    [87, 82, false],
  ] as const) {
    const limit = a.limit("low");
    sizes.push(limit);
    a.observe(limit, completion, reasoning, clipped);
  }
  expect(sizes).toEqual([256, 320, 320, 384]);
  expect(b.limit("low")).toBe(256);
  for (let i = 0; i < 3; i++) a.observe(a.limit("low"), 15, 12, false);
  expect(a.limit("low")).toBe(192);
  expect(b.limit("minimal")).toBe(160);
  expect(continuation([0, 0], 0, false)).toEqual([]);
  expect(continuation([1, 5], 0, false)).toEqual([5]);
  expect(continuation([1, 5], 0, true)).toEqual([1, 5]);
  expect(bubbleSituation("foe3", [4, 2, 4, 5], true)).toContain("last THTC avoid TC");
});
test("三招按模型原序执行，续招不计费，下一单反馈实际历史", async ({ page }) => {
  let blue = 0,
    pink = 0;
  await page.route(endpoint, (r) => {
    const b = r.request().postDataJSON();
    const isBlue = b.model === "google/gemini-3.6-flash";
    if (isBlue) {
      blue++;
      expect(b.reasoning.effort).toBe("minimal");
      expect(b.max_tokens).toBe(blue === 1 ? 160 : 96);
      if (blue === 2) expect(b.messages[1].content).toContain("last BTC");
    } else pink++;
    return r.fulfill({
      json: {
        model: r.request().postDataJSON().model,
        choices: [
          {
            finish_reason: "stop",
            message: { content: isBlue ? (blue === 1 ? "BTC" : "HDB") : "DCH", reasoning: "LLL" },
          },
        ],
        usage: {
          prompt_tokens: 52,
          completion_tokens: 8,
          completion_tokens_details: { reasoning_tokens: 5 },
          total_tokens: 60,
        },
      },
    });
  });
  await page.goto("/battle/bubble");
  await page.locator('input[id$="-model"]').first().fill("google/gemini-3.6-flash");
  for (let i = 0; i < 2; i++)
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("test-" + i);
  await page.getByText("开始对战").click();
  const side = page.getByLabel("蓝方指挥台");
  await expect(side).toContainText("优先炸箱");
  await expect(side).toContainText("卡位封路", { timeout: 10000 });
  await expect(side).toContainText("抢占中心", { timeout: 10000 });
  await expect(side).toContainText("指令来自 #1");
  await expect(side).toContainText("有效 1 · 60 tokens");
  expect([blue, pink]).toEqual([1, 1]);
  await expect(side).toContainText("指令来自 #2", { timeout: 10000 });
  await expect(side).toContainText("追击对手");
  await page.getByText("结束对局").click();
});

test("短测对双方限次，首条截断重试也占用预算，停机不产生新指令", async ({ page }) => {
  const calls = [0, 0];
  await page.route(endpoint, (r) => {
    const i = Number(r.request().headers().authorization.slice(-1));
    calls[i]++;
    const cut = !i && calls[i] === 1;
    return r.fulfill({
      json: {
        model: r.request().postDataJSON().model,
        choices: [
          {
            finish_reason: cut ? "length" : "stop",
            message: { content: cut ? "BH" : i ? "DCH" : "0", reasoning: "HHH" },
          },
        ],
      },
    });
  });
  await page.goto("/battle/bubble");
  for (let i = 0; i < 2; i++)
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("test-" + i);
  const short = page.getByRole("checkbox", { name: /短测/ });
  await expect(short).not.toBeChecked();
  await short.check();
  await page.getByText("开始对战").click();
  await expect(page.getByRole("status")).toHaveText("短测结束 · 达到测试上限", { timeout: 12500 });
  expect(calls).toEqual([2, 1]);
  await expect(page.getByLabel("蓝方指挥台")).toContainText("优先炸箱");
  await expect(page.getByLabel("蓝方指挥台")).toContainText("指令来自 #2");
});

test("短测墙钟到时停止，不等待第三次付费请求", async ({ page }) => {
  const calls = [0, 0];
  await page.route(endpoint, (r) => {
    const i = Number(r.request().headers().authorization.slice(-1));
    calls[i]++;
    return r.fulfill({
      json: {
        model: r.request().postDataJSON().model,
        choices: [{ finish_reason: "stop", message: { content: i ? "BDT" : "HBD" } }],
      },
    });
  });
  await page.goto("/battle/bubble");
  for (let i = 0; i < 2; i++)
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("test-" + i);
  await page.getByRole("checkbox", { name: /短测/ }).check();
  await page.getByText("开始对战").click();
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  await expect(page.getByRole("status")).toHaveText("短测结束 · 达到时间上限", { timeout: 39500 });
  expect(calls).toEqual([2, 2]);
});

test("仅手动选择时换到关闭推理的型号，跳过重复的续招且不替换模型选择", async ({ page }) => {
  let count = 0;
  await page.route(endpoint, (r) => {
    const body = r.request().postDataJSON();
    const blue = r.request().headers().authorization.endsWith("0");
    if (blue) {
      count++;
      expect(body.model).toBe("google/gemini-3.1-flash-lite");
      expect(body.reasoning).toEqual({ effort: "none" });
      expect(body.max_tokens).toBe(16);
    }
    return r.fulfill({
      json: {
        model: r.request().postDataJSON().model,
        choices: [{ finish_reason: "stop", message: { content: blue ? "BBC" : "DCH" } }],
      },
    });
  });
  await page.goto("/battle/bubble");
  const model = page.locator('input[id$="-model"]').first();
  await model.fill("google/gemini-3.8-flash");
  await expect(page.getByText(/当前请求最低推理档 low/)).toBeVisible();
  await expect(model).toHaveValue("google/gemini-3.8-flash");
  await page.getByRole("button", { name: /改用 Gemini/ }).click();
  await expect(model).toHaveValue("google/gemini-3.1-flash-lite");
  for (let i = 0; i < 2; i++)
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("test-" + i);
  await page.getByText("开始对战").click();
  await expect(page.getByLabel("蓝方指挥台")).toContainText("抢占中心", { timeout: 12000 });
  await expect(page.getByText(/已跳过重复或不可达指令/)).toBeVisible();
  expect(count).toBe(1);
  await page.getByText("结束对局").click();
});
