import { test, expect } from "@playwright/test";
import { parsePlan } from "../lib/duel";
import { games } from "../lib/duel-catalog";

const router = "https://openrouter.ai/api/v1/chat/completions";
const deep = "https://api.deepseek.com/v1/chat/completions";
const model = "deepseek/deepseek-v4.1-flash-1214";

test("战术只接受唯一明确指令，不提取推理或解释中的数字", () => {
  const parse = (s: string) => parsePlan(s, games.bubble.tactics);
  for (const text of ["2", "２。", "追击对手", "选择：2", '```json\n{"plan":"2"}\n```', "`2`"])
    expect(parse(text)).toBe(2);
  for (const text of ["", "20", "-1", "1 or 3", "1.2", "<think>2</think>", '{"plan":1,"move":2}', "3秒后选2"])
    expect(parse(text)).toBeNull();
});

test("泡泡竞技场 · OpenRouter 与直连并行首发，截断仅重试一方，统计真实用量", async ({ page }) => {
  let blue = 0,
    pink = 0;
  let accept!: () => void;
  const release = new Promise<void>((resolve) => {
    accept = resolve;
  });
  await page.route(router, async (r) => {
    const body = r.request().postDataJSON();
    expect(body.model).toBe(model);
    expect(body.reasoning).toEqual({ effort: "none" });
    expect(body.thinking).toBeUndefined();
    expect(body.max_tokens).toBe(blue === 1 ? 32 : 16);
    blue++;
    if (blue === 1)
      return r.fulfill({
        json: {
          model: r.request().postDataJSON().model,
          choices: [{ finish_reason: "length", message: { content: "", reasoning: "1" } }],
          usage: { prompt_tokens: 84, completion_tokens: 128, total_tokens: 212 },
        },
      });
    if (blue === 2) await release;
    await r.fulfill({
      json: {
        model: r.request().postDataJSON().model,
        choices: [{ finish_reason: "stop", message: { content: '```json\n{"plan":"0"}\n```' } }],
        usage: { total_tokens: 64 },
      },
    });
  });
  await page.route(deep, async (r) => {
    const body = r.request().postDataJSON();
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.reasoning).toBeUndefined();
    pink++;
    await r.fulfill({
      json: {
        choices: [{ finish_reason: "stop", message: { content: pink === 1 ? "谨慎避险" : "0" } }],
        usage: { total_tokens: 60 },
      },
    });
  });
  await page.goto("/battle/bubble");
  const fields = page.locator("fieldset");
  await fields.nth(0).locator('input[id$="-model"]').fill(model);
  await fields.nth(1).locator("select").selectOption("deepseek");
  for (let i = 0; i < 2; i++)
    await fields
      .nth(i)
      .locator("input[type=password]")
      .fill("mock-arena-" + i);
  await page.getByText("开始对战").click();
  await expect(page.getByText("采用谨慎避险")).toBeVisible();
  await expect(page.getByText("输出截断 · 重试首条")).toBeVisible();
  await expect(page.locator("time")).toHaveText("00:00");
  await expect(page.getByLabel("蓝方指挥台")).toContainText("尚无指令");
  await expect.poll(() => blue).toBe(2);
  await page.waitForTimeout(180);
  accept();
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  await expect(page.getByText(/#2 · \d+ ms · \+64 tokens/)).toBeVisible();
  const ms = await page.getByText(/#2 · \d+ ms/).innerText();
  expect(Number(ms.match(/(\d+) ms/)![1])).toBeGreaterThanOrEqual(170);
  await expect(page.getByLabel("蓝方指挥台")).toContainText("有效 1 · 276 tokens");
  await expect(page.getByLabel("蓝方指挥台")).toContainText("优先炸箱");
  expect(pink).toBe(1);
  await expect(page.locator("time")).toHaveText(/00:(0[89]|1[0-4])/, { timeout: 14000 });
  await expect(page.getByLabel("粉方指挥台")).toContainText("有效 2 · 120 tokens");
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  await page.getByText("结束对局").click();
});

test("空正文或冲突指令不能触发开赛，首发重试有上限", async ({ page }) => {
  let blue = 0,
    pink = 0;
  await page.route(router, (r) => {
    const bad = r.request().headers().authorization.endsWith("blue");
    if (bad) blue++;
    else pink++;
    return r.fulfill({
      json: {
        choices: [
          {
            finish_reason: "stop",
            message: { content: bad ? (blue === 1 ? "" : '{"move":2,"plan":1}') : "3", reasoning: "2" },
          },
        ],
      },
    });
  });
  await page.goto("/battle/bubble");
  for (const [i, name] of ["blue", "pink"].entries())
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("mock-" + name);
  await page.getByText("开始对战").click();
  await expect(page.getByRole("status")).toContainText("未开赛 · 蓝方战术格式错误");
  await expect(page.getByText("未返回正文 · 重试首条")).toBeVisible();
  await expect(page.getByLabel("蓝方指挥台")).toContainText("有效 0");
  await expect(page.getByText(/用量未回传/).first()).toBeVisible();
  await expect(page.locator("time")).toHaveText("00:00");
  expect([blue, pink]).toEqual([2, 1]);
});

test("泡泡竞技场 · 三种曾在六秒内自伤的组合均能进入第二次战术更新", async ({ page, request }) => {
  // Give Chrome a real parent origin before it creates an opaque sandbox.
  await page.goto("/battle/bubble");
  const response = await request.get("/arcade/duel-bubble.json");
  expect(response.ok()).toBeTruthy();
  const { html } = await response.json();
  // Replay the public sandbox with its own physics and catch-up clock, no model requests.
  for (const plans of [
    [0, 0],
    [1, 3],
    [3, 2],
  ]) {
    const result = await page.evaluate(
      async ({ html, plans }) => {
        const frame = document.createElement("iframe");
        frame.sandbox.add("allow-scripts");
        const loaded = new Promise<void>((resolve) => {
          frame.onload = () => resolve();
        });
        frame.srcdoc = html;
        document.body.append(frame);
        await loaded;
        const { port1, port2 } = new MessageChannel();
        return new Promise<number>((resolve, reject) => {
          const timer = setTimeout(() => reject(Error("对战初始化超时")), 12000);
          port1.onmessage = ({ data }) => {
            if (data.error || data.finished || data.turn >= 40) {
              clearTimeout(timer);
              port1.close();
              frame.remove();
              resolve(data.error ? -1 : data.turn);
            } else port1.postMessage({ turn: data.turn, plans, catchUp: true });
          };
          frame.contentWindow!.postMessage("duel:init", "*", [port2]);
        });
      },
      { html, plans },
    );
    expect(result, plans.join("/")).toBe(40);
  }
});

test("星舰双杀 · 自动加赛并保留累计用量，直到一方获胜", async ({ page }) => {
  await page.route(router, (r) =>
    r.fulfill({
      json: {
        choices: [{ message: { content: "1" }, finish_reason: "stop" }],
        usage: { total_tokens: 21 },
      },
    }),
  );
  await page.goto("/battle/orbit");
  await expect(page.getByRole("status")).toHaveText("等待开局", { timeout: 18000 });
  for (const [i, name] of ["blue", "pink"].entries())
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("mock-orbit-" + name);
  await page.getByText("开始对战").click();
  await expect(page.getByRole("status")).toHaveText(/^对局结束 · (蓝方|粉方)获胜$/, { timeout: 50000 });
  await expect(page.getByText(/加赛第 1 场/)).toBeVisible();
  for (const side of ["蓝方", "粉方"]) {
    const text = await page.getByLabel(side + "指挥台").innerText();
    const m = text.match(/(\d+) 次 · 有效 (\d+) · (\d+) tokens/)!;
    expect(Number(m[1])).toBeGreaterThan(2);
    expect(m[1]).toBe(m[2]);
    expect(Number(m[3])).toBe(Number(m[1]) * 21);
  }
});
