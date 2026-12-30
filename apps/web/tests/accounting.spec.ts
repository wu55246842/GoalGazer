import { test, expect, type Page } from "@playwright/test";
import { modelIssue, parseCommands } from "../lib/duel";
import { readReceipt } from "../lib/generate";

const endpoint = "https://openrouter.ai/api/v1/chat/completions";
const lite = "google/gemini-3.1-flash-lite",
  old = "google/gemini-3.8-flash",
  mini = "openai/gpt-5.4-mini";
const start = (page: Page) => page.getByRole("button", { name: "开始对战" });
async function setup(page: Page, blue = lite) {
  await page.goto("/battle/bubble");
  await expect(page.getByRole("status")).toHaveText("等待开局");
  for (const [i, model] of [blue, mini].entries()) {
    const slot = page.locator("fieldset").nth(i);
    await slot.locator('input[id$="-model"]').fill(model);
    await slot.locator("input[type=password]").fill("fake-receipt-" + i);
  }
}
function response(model: string, content: string, usage?: Record<string, unknown>) {
  return { json: { model, choices: [{ finish_reason: "stop", message: { content } }], usage } };
}

test("固定型号只认可同型号快照，严格解析整条战术和用量", () => {
  expect(modelIssue(lite + ":nitro", lite + "-20260507")).toBe("");
  expect(modelIssue(mini, mini + "-2026-03-17")).toBe("");
  expect(modelIssue(lite, old)).toBeTruthy();
  expect(modelIssue(mini, mini + "-other")).toBeTruthy();
  expect(modelIssue(mini)).toBeTruthy();
  expect(modelIssue("openrouter/free", old)).toBe("");
  for (const s of ['"BTH"', '["B","T","H"]', "B → T → H", '{"plan":"BTH"}'])
    expect(parseCommands(s, "bubble")).toEqual([0, 4, 2]);
  for (const s of ['{"plan":"BTH","other":"HBT"}', '["B","T"]', "B -> T → H try", '"BTH'])
    expect(parseCommands(s, "bubble")).toBeNull();
  expect(readReceipt(lite, { total_tokens: 0 }).total).toBe(0);
  expect(readReceipt(lite, { completion_tokens: 5 }).total).toBeUndefined();
  expect(
    readReceipt(lite, {
      prompt_tokens: 48,
      completion_tokens: 274,
      completion_tokens_details: { reasoning_tokens: 270 },
    }).total,
  ).toBe(322);
  expect(readReceipt(lite, { total_tokens: 35, prompt_tokens: 25, completion_tokens: 9 }).total).toBe(35);
});

test("已保存配置切换后跨页恢复，搜索须确认，短测不覆盖原选择", async ({ page }) => {
  await page.route("https://openrouter.ai/api/v1/models", (r) =>
    r.fulfill({ json: { data: [{ id: lite }, { id: old }] } }),
  );
  await page.route(endpoint, (r) => r.abort());
  await setup(page, old);
  const blue = page.locator("fieldset").first();
  const model = blue.locator('input[id$="-model"]');
  await blue.getByText("保存到本机", { exact: true }).click();
  await expect(blue.getByText("已保存到本机")).toBeVisible();
  await blue.getByText("从平台获取模型").click();
  const input = blue.getByLabel("蓝方搜索模型");
  await input.fill("3.1-flash-lite");
  await expect(start(page)).toBeDisabled();
  await input.press("Enter");
  await expect(model).toHaveValue(lite);
  await expect(start(page)).toBeEnabled();
  await expect(blue.getByText("已保存到本机")).toBeVisible();
  await page.reload();
  await expect(model).toHaveValue(lite);
  await page.getByRole("checkbox", { name: /短测/ }).check();
  await model.fill(old);
  await model.blur();
  await page.reload();
  await expect(model).toHaveValue(lite);
  await model.fill(old);
  await model.blur();
  await expect(blue.getByText("已保存到本机")).toBeVisible();
  await blue.getByRole("button", { name: /改用 Gemini/ }).click();
  await expect(blue.getByText("已保存到本机")).toBeVisible();
  await page.goto("/battle/orbit");
  await expect(model).toHaveValue(lite);
});

test("实发型号和推理参数，GPT 格式失败后只对该方约束输出，计入两次用量", async ({ page }) => {
  let pink = 0;
  await page.route(endpoint, (r) => {
    const b = r.request().postDataJSON();
    expect(b.models).toBeUndefined();
    expect(b.provider.require_parameters).toBe(true);
    expect(b.reasoning).toEqual({ effort: "none" });
    expect(b.max_tokens).toBe(16);
    if (b.model === lite)
      return r.fulfill(
        response(lite + "-20260507", "BDH", {
          prompt_tokens: 50,
          completion_tokens: 3,
          completion_tokens_details: { reasoning_tokens: 0 },
        }),
      );
    expect(b.model).toBe(mini);
    expect(b.temperature).toBeUndefined();
    pink++;
    if (pink === 1) return r.fulfill(response(mini, "wrong", { total_tokens: 61 }));
    expect(b.response_format.json_schema.strict).toBe(true);
    return r.fulfill(response(mini, '{"plan":"THB"}', { total_tokens: 76 }));
  });
  await setup(page);
  await start(page).click();
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  const blue = page.getByLabel("蓝方指挥台");
  await expect(blue).toContainText("平台回传 " + lite + "-20260507");
  await expect(blue).toContainText("有效 1 · 53 tokens");
  await expect(blue).toContainText("推理 0");
  await expect(page.getByLabel("粉方指挥台")).toContainText("有效 1 · 137 tokens");
  await page.getByText("结束对局").click();
});

test("错型号回执计费但不执行或重试", async ({ page }) => {
  let calls = 0;
  await page.route(endpoint, (r) => {
    if (r.request().postDataJSON().model === lite) {
      calls++;
      return r.fulfill(response(old, "HTB", { total_tokens: 213 }));
    }
    return r.fulfill(response(mini, "DTC"));
  });
  await setup(page);
  await start(page).click();
  await expect(page.getByRole("status")).toContainText("蓝方平台型号不匹配");
  const blue = page.getByLabel("蓝方指挥台");
  await expect(blue).toContainText("平台回传 " + old);
  await expect(blue).toContainText("有效 0 · 213 tokens");
  expect(calls).toBe(1);
});

test("结束后补记已发送的回执，迟到指令不生效，遗漏用量不当作零", async ({ page }) => {
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  await page.route(endpoint, async (r) => {
    calls++;
    if (r.request().postDataJSON().model === mini) return r.fulfill(response(mini, "DBT"));
    await hold;
    return r.fulfill(
      response(lite, "BTH", {
        prompt_tokens: 48,
        completion_tokens: 274,
        total_tokens: 322,
        completion_tokens_details: { reasoning_tokens: 270 },
      }),
    );
  });
  await setup(page);
  await start(page).click();
  await expect.poll(() => calls).toBe(2);
  await expect(page.getByLabel("粉方指挥台")).toContainText("用量未回传 1 笔");
  await page.getByText("结束对局").click();
  await expect(page.getByText("结算中 · 等待用量回执")).toBeDisabled();
  release();
  await expect(page.getByText("返回同屏准备")).toBeEnabled();
  const blue = page.getByLabel("蓝方指挥台");
  await expect(blue).toContainText("有效 0 · 322 tokens");
  await expect(blue).toContainText("推理 270");
  await expect(blue).toContainText("尚无指令");
  await expect(page.getByRole("status")).toHaveText("已手动停止");
  expect(calls).toBe(2);
});
