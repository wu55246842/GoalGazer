import { test, expect } from "@playwright/test";
import { parseCommands } from "../lib/duel";
import { fastRouterEffort } from "../lib/platforms";

const endpoint = "https://openrouter.ai/api/v1/chat/completions";
test("回填模型沿用适配的最低推理强度，未知模型不猜测", () => {
  expect(fastRouterEffort("google/gemini-3.8-flash:nitro")).toBe("low");
  expect(fastRouterEffort("google/gemini-3.5-flash")).toBe("minimal");
  expect(fastRouterEffort("google/gemini-3-flash-preview")).toBe("none");
  expect(fastRouterEffort("~google/gemini-pro-latest")).toBe("low");
  expect(fastRouterEffort("google/gemini-unknown")).toBeNull();
});
test("只执行完整双招，旧指令仍可用，其他游戏不接收新增编号", () => {
  expect(parseCommands("[4, 5]", "bubble", true)).toEqual([4, 5]);
  expect(parseCommands("4", "bubble")).toEqual([4]);
  for (const text of ["[3,", "[1,2", "1", "[2,3,4]", "[0,6]", "分析 [5,4]", "[5,4] 还有"])
    expect(parseCommands(text, "bubble", true)).toBeNull();
  for (const text of ["4", '{"plan":"5"}', "[1,2]"]) expect(parseCommands(text, "orbit")).toBeNull();
});

test("回填 Gemini 低推理 · 截断限额只放宽一次，双招独立执行且无重复计费", async ({ page }) => {
  const limits: number[] = [];
  let pink = 0;
  await page.route(endpoint, (r) => {
    const b = r.request().postDataJSON();
    const blue = b.model === "google/gemini-3.8-flash";
    if (blue) {
      limits.push(b.max_tokens);
      expect(b.reasoning).toEqual({ effort: "low" });
      expect(b.response_format.json_schema.schema).toMatchObject({
        type: "array",
        minItems: 2,
        maxItems: 2,
        items: { enum: [0, 1, 2, 3, 4, 5] },
      });
      expect(b.messages[0].content).toContain("4封路5抢中");
      expect(b.messages[1].content).toContain("道具距");
    } else pink++;
    const cut = blue && limits.length === 1;
    return r.fulfill({
      json: {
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
  expect(limits).toEqual([160, 224]);
  expect(pink).toBe(1);
  await expect.poll(() => limits, { timeout: 10000 }).toEqual([160, 224, 160]);
  await expect(page.getByLabel("蓝方指挥台")).toContainText("有效 2 · 394 tokens");
  await page.getByText("结束对局").click();
});

test("Gemini 通道拒绝结构化输出时只回退该方，完整双招压线可用", async ({ page }) => {
  let attempts = 0;
  await page.route(endpoint, (r) => {
    const b = r.request().postDataJSON();
    if (b.model === "google/gemini-3.6-flash") {
      attempts++;
      expect(b.reasoning.effort).toBe("minimal");
      if (attempts === 1) {
        expect(b.response_format.type).toBe("json_schema");
        return r.fulfill({ status: 400, json: { error: { message: "unsupported schema" } } });
      }
      expect(b.response_format).toBeUndefined();
    }
    return r.fulfill({ json: { choices: [{ finish_reason: "length", message: { content: "[4,5]" } }] } });
  });
  await page.goto("/battle/bubble");
  await page.locator('input[id$="-model"]').first().fill("google/gemini-3.6-flash");
  for (let i = 0; i < 2; i++)
    await page
      .locator("input[type=password]")
      .nth(i)
      .fill("test-" + i);
  await page.getByText("开始对战").click();
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  expect(attempts).toBe(2);
  await page.getByText("结束对局").click();
});
