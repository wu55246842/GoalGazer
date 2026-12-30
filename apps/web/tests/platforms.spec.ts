import { test, expect, type Page } from "@playwright/test";
import { apiTarget, newAccount, presets } from "../lib/platforms";

const v2 = "ai_arcade_llm_config_v2";
const legacy = "ai_arcade_openrouter_config_v1";
const apiKey = "test-platform-secret";
const ready = JSON.stringify({ status: "ready" });
function reply(protocol: string, text = ready) {
  if (protocol === "anthropic")
    return {
      type: "message",
      id: "msg_123",
      role: "assistant",
      stop_reason: "end_turn",
      model: "claude-haiku-4-5",
      content: [{ type: "text", text }],
      usage: { input_tokens: 10, output_tokens: 5 },
    };
  if (protocol === "google")
    return {
      candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }],
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 },
    };
  if (protocol === "responses")
    return {
      id: "resp_123",
      object: "response",
      created_at: 1770000000,
      status: "completed",
      model: "gpt-5.4-mini",
      output: [
        {
          type: "message",
          id: "msg_11",
          role: "assistant",
          status: "completed",
          content: [{ type: "output_text", text, annotations: [] }],
        },
      ],
      usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
    };
  return { choices: [{ message: { content: text }, finish_reason: "stop" }], usage: { total_tokens: 15 } };
}

async function settings(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "立即配置 API Key" }).click();
  return page.getByRole("dialog");
}

test("模型目录、原生协议、密钥隔离及配置保存", async ({ page }, info) => {
  const dialog = await settings(page);
  const platform = dialog.getByLabel("模型平台", { exact: true });
  const key = dialog.locator("input[type=password]");
  const seen: string[] = [];
  for (const id of ["anthropic", "openai", "google", "deepseek"] as const) {
    const account = newAccount(id);
    const { url } = apiTarget(account);
    await page.route(url, (r) => {
      const req = r.request();
      const headers = req.headers();
      const data = req.postDataJSON();
      if (id === "google") {
        expect(headers["x-goog-api-key"]).toBe(apiKey);
        expect(data.contents[0].parts[0].text).toContain("ready");
      } else if (id === "anthropic") {
        expect(headers["x-api-key"]).toBe(apiKey);
        expect(headers["anthropic-version"]).toBe("2023-06-01");
        expect(data.system[0].text).toBeTruthy();
      } else {
        expect(headers.authorization).toBe("Bearer " + apiKey);
        if (id === "openai") expect(data.store).toBe(false);
        expect(data.model).toBe(account.model);
      }
      seen.push(id);
      return r.fulfill({ json: reply(presets[id].protocol) });
    });
    await platform.selectOption(id);
    await expect(key).toHaveValue("");
    await expect(dialog.getByLabel("模型 ID", { exact: true })).toHaveValue(account.model);
    await key.fill(apiKey);
    await dialog.getByRole("button", { name: "测试连接" }).click();
    await expect(dialog.getByText(/连接成功/)).toBeVisible({ timeout: 10000 });
  }
  expect(seen).toEqual(["anthropic", "openai", "google", "deepseek"]);
  await dialog.getByLabel("选择模型", { exact: true }).click();
  await dialog.getByLabel("搜索模型").fill("deepseek-v4-pro");
  await dialog
    .getByRole("button", { name: /deepseek.v4.pro/i })
    .first()
    .click();
  await expect(dialog.getByLabel("模型 ID", { exact: true })).toHaveValue("deepseek-v4-pro");
  await page.screenshot({ path: info.outputPath("providers.png") });
  await dialog.getByText("保存并返回").click();
  await page.reload();
  await expect(page.getByText("DeepSeek 已配置")).toBeVisible();
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), v2)).toMatchObject({
    apiKey,
    provider: "deepseek",
    model: "deepseek-v4-pro",
  });
});

test("自定义接口只在浏览器访问，支持模型发现、改地址清空密钥与移动布局", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 760 });
  const dialog = await settings(page);
  const proxies: string[] = [];
  await page.route("**/api/llm**", (r) => {
    proxies.push(r.request().url());
    return r.abort();
  });
  await dialog.getByLabel("模型平台", { exact: true }).selectOption("custom");
  const key = dialog.locator("input[type=password]");
  const url = dialog.getByLabel(/Base URL/);
  await url.fill("https://gateway.example/v2/");
  await key.fill(apiKey);
  await page.route("https://gateway.example/v2/models", (r) => {
    expect(r.request().headers().authorization).toBe("Bearer " + apiKey);
    return r.fulfill({ json: { data: [{ id: "my-team/arcade-model" }] } });
  });
  await dialog.getByText("从平台获取模型").click();
  await dialog.getByText("my-team/arcade-model", { exact: true }).click();
  await page.route("https://gateway.example/v2/chat/completions", (r) => {
    expect(r.request().postDataJSON().model).toBe("my-team/arcade-model");
    return r.fulfill({ json: reply("chat") });
  });
  await dialog.getByRole("button", { name: "测试连接" }).click();
  await expect(dialog.getByText(/连接成功/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("mobile-settings.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await url.fill("http://wrong.example/v1");
  await expect(key).toHaveValue("");
  await key.fill(apiKey);
  await dialog.getByLabel("模型 ID", { exact: true }).fill("custom");
  await expect(dialog.getByRole("button", { name: "测试连接" })).toBeDisabled();
  expect(proxies).toEqual([]);
});

test("两名玩家使用不同平台直接对战", async ({ page }) => {
  const calls = [0, 0];
  await page.goto("/battle");
  await page.getByRole("button", { name: /光轨对决/ }).click();
  for (const [i, id] of (["google", "anthropic"] as const).entries()) {
    const seat = page.locator("fieldset").nth(i);
    await seat.locator("select").selectOption(id);
    await seat.locator("input[type=password]").fill(apiKey + i);
    await page.route(apiTarget(newAccount(id)).url, (r) => {
      const req = r.request();
      expect(req.headers()[i ? "x-api-key" : "x-goog-api-key"]).toBe(apiKey + i);
      expect(req.postData()).not.toContain(apiKey);
      calls[i]++;
      return r.fulfill({ json: reply(id, i ? "0" : "1") });
    });
  }
  await page.getByRole("button", { name: "开始对战" }).click();
  await expect(page.getByRole("status")).toHaveText("实时竞赛中");
  await expect(page.getByText(/有效 1 · 15 tokens/)).toHaveCount(2);
  await expect(page.getByText("采用切断路线")).toBeVisible();
  await page.getByText("结束对局").click();
  expect(calls).toEqual([1,1]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(apiKey);
});

test("旧版 OpenRouter 密钥只迁移给 OpenRouter", async ({ page }) => {
  await page.addInitScript(
    ({ legacy, apiKey }) =>
      localStorage.setItem(legacy, JSON.stringify({ apiKey, customModel: "legacy/model" })),
    { legacy, apiKey },
  );
  await page.goto("/");
  await page.getByText("切换模型 / 修改配置").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("模型平台", { exact: true })).toHaveValue("openrouter");
  await expect(dialog.getByLabel("模型 ID", { exact: true })).toHaveValue("legacy/model");
  await dialog.getByLabel("模型平台", { exact: true }).selectOption("google");
  await expect(dialog.locator("input[type=password]")).toHaveValue("");
  await dialog.getByText("保存并返回").click();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(apiKey);
});

test("代理拒绝用户自定义目标", async ({ request }) => {
  for (const provider of ["custom", "unknown"]) {
    const response = await request.post("/api/llm?provider=" + provider, {
      headers: { "x-llm-key": apiKey },
      data: {},
    });
    expect(response.status()).toBe(400);
  }
});

test("自定义原生协议与站内代理分开路由", async ({ page }) => {
  const dialog = await settings(page);
  const platform = dialog.getByLabel("模型平台", { exact: true });
  await platform.selectOption("custom");
  const protocol = dialog.getByLabel("接口协议", { exact: true });
  const key = dialog.locator("input[type=password]");
  const send = dialog.getByRole("button", { name: "测试连接" });
  for (const [id, suffix] of [
    ["anthropic", "messages"],
    ["google", "models/my-model:generateContent"],
    ["responses", "responses"],
  ]) {
    await protocol.selectOption(id);
    await expect(key).toHaveValue("");
    await dialog.getByLabel(/Base URL/).fill("https://gateway.example/v1");
    await dialog.getByLabel("模型 ID", { exact: true }).fill("my-model");
    await key.fill(apiKey);
    await page.route("https://gateway.example/v1/" + suffix, (r) => r.fulfill({ json: reply(id) }));
    await send.click();
    await expect(dialog.getByText(/连接成功/)).toBeVisible();
  }
  await platform.selectOption("google");
  await key.fill(apiKey);
  await dialog.locator("summary").click();
  await dialog.getByText("通过本站代理转发请求").click();
  await page.route("**/api/llm?**", (r) => {
    const req = r.request();
    const params = new URL(req.url()).searchParams;
    expect(params.get("provider")).toBe("google");
    expect(params.get("model")).toBe(presets.google.model);
    expect(req.headers()["x-llm-key"]).toBe(apiKey);
    expect(req.url()).not.toContain(apiKey);
    return r.fulfill({ json: reply("google") });
  });
  await send.click();
  await expect(dialog.getByText(/连接成功/)).toBeVisible();
});
