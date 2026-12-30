import { expect, test, type Page, type Route } from "@playwright/test";

const key = "test-only-openrouter";
const url = "/play/barrens-outpost";
const endpoint = "https://openrouter.ai/api/v1/chat/completions";
const start = (page: Page) => page.getByRole("button", { name: "启动 AI 自动游玩" });
const pause = (page: Page) => page.getByRole("button", { name: "暂停 AI 托管" });
const resume = (page: Page) => page.getByRole("button", { name: "继续 AI 托管" });
const game = (page: Page) => page.frameLocator("iframe");

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.**/**", route => route.abort());
  await page.route("https://openrouter.ai/**", route => route.abort());
  await page.route("**/api/openrouter", route => route.abort());
  page.on("pageerror", error => { throw error; });
});

// Let Chrome finish compositing the scrolled, sandboxed iframe before clicking it.
async function clickInGame(page: Page, selector: string) {
  const button = game(page).locator(selector).first();
  await button.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await button.click();
}

async function openGame(page: Page, settings = {}) {
  await page.addInitScript(config => {
    if (window === window.top) localStorage.setItem("ai_arcade_openrouter_config_v1", JSON.stringify(config));
  }, { apiKey: key, decisionIntervalMs: 100, ...settings });
  await page.goto(url);
  await expect(start(page)).toBeEnabled();
  await expect(game(page).locator("#title-screen")).toBeVisible();
}

function respond(route: Route, cardIndex = 1) {
  const action = { action: "PICK_CARD", cardIndex, move: "right", reasoning: "提高存活机会" };
  return route.fulfill({ json: {
    choices: [{ message: { content: JSON.stringify(action) } }], usage: { total_tokens: 123 },
  } });
}

test("原版可独立运行，升级时自动调用模型并应用所选卡牌", async ({ page }, info) => {
  const calls: string[] = [];
  await page.route(endpoint, async route => {
    expect(route.request().headers().authorization).toBe("Bearer " + key);
    const { messages } = route.request().postDataJSON();
    const state = JSON.parse(messages[1].content.split("\n")[0]);
    expect(state.cards).toHaveLength(3);
    expect(state.tower.level).toBe(calls.length + 2);
    expect(state.tower.x).toBe(240 + calls.length * 8);
    expect(state.modules).toEqual(calls);
    calls.push(state.cards[1].name);
    await respond(route);
  });
  await openGame(page);
  await expect(page.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
  await expect(page.locator("iframe")).not.toHaveAttribute("srcdoc", new RegExp(key));
  await expect(page.getByText("单步思考")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("desktop.png"), fullPage: true });
  await start(page).click();
  await expect(game(page).locator("#time-value")).toHaveText("00:01");
  expect(calls).toHaveLength(0);
  await pause(page).click();
  await expect(game(page).locator("#pause-screen")).toBeVisible();
  await resume(page).click();
  await expect(page.getByText("提高存活机会", { exact: true })).toHaveCount(2, { timeout: 45000 });
  expect(calls).toHaveLength(2);
  await expect(page.getByText("246", { exact: true })).toBeVisible();
  await expect(game(page).locator("#level-value")).toHaveText("LV. 03");
  await page.screenshot({ path: info.outputPath("battle.png"), fullPage: true });
});

// Run normal upstream simulation steps without waiting minutes for a full match.
// Never grant XP, spawn cards, modify health or set the result directly.
async function advance(page: Page) {
  const frame = page.frames().find(f => f.parentFrame());
  if (!frame) throw new Error("Missing game");
  return frame.evaluate<number>(`(() => {
    for (let i = 0; i < 3600 && game.state === STATES.PLAYING; i++) game.update(1 / 60);
    return game.modules.length;
  })()`);
}

test("选卡等待、暂停、无效操作、恢复和旧请求隔离", async ({ page }, info) => {
  const held: Route[] = [];
  await page.route(endpoint, async route => { held.push(route); });
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page);
  await page.getByLabel("连续托管").uncheck();
  await clickInGame(page, "#start-button");
  await expect(game(page).locator("#hud")).toBeVisible();
  await advance(page);
  await expect.poll(() => held.length).toBe(1);
  await expect(game(page).locator(".upgrade-card")).toHaveCount(3);
  const choices = await game(page).locator(".card-name").allTextContents();
  const clock = await game(page).locator("#time-value").textContent();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath("mobile.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await clickInGame(page, ".upgrade-card");
  await page.keyboard.press("2");
  await expect(game(page).locator("#upgrade-screen")).toBeVisible();
  await pause(page).click();
  await respond(held[0]);
  await resume(page).click();
  await expect.poll(() => held.length).toBe(2);
  await respond(held[1], 3);
  await expect(resume(page)).toBeVisible();
  await expect(page.getByText(/选卡指令无效/).first()).toBeVisible();
  expect(await game(page).locator(".card-name").allTextContents()).toEqual(choices);
  await expect(game(page).locator("#time-value")).toHaveText(clock!);
  await resume(page).click();
  await expect.poll(() => held.length).toBe(3);
  await respond(held[2], 0);
  await expect(game(page).locator("#upgrade-screen")).toBeHidden();
  await expect(page.getByText("第 2 级 · 已装配「" + choices[0] + "」")).toBeVisible();
  await advance(page);
  await expect.poll(() => held.length).toBe(4);
  await page.getByTitle("重置对局").click();
  await respond(held[3]);
  await expect(game(page).locator("#title-screen")).toBeVisible();
  await expect(page.getByText("暂无 AI 决策记录")).toBeVisible();
  await expect(start(page)).toBeEnabled();
});

test("代理、视觉请求、模型失败后保留原局", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/openrouter", async route => {
    calls++;
    expect(route.request().headers()["x-openrouter-key"]).toBe(key);
    const { messages, model } = route.request().postDataJSON();
    expect(model).toBe("custom/mock");
    expect(messages[1].content[0].text).toContain("cards");
    expect(messages[1].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/);
    if (calls === 1) {
      await route.fulfill({ status: 429, json: { error: { message: "mock quota" } } });
    } else {
      await respond(route, 2);
    }
  });
  await openGame(page, { useServerProxy: true, visionEnabled: true, customModel: "custom/mock" });
  await page.getByLabel("连续托管").uncheck();
  await start(page).click();
  await expect(game(page).locator("#hud")).toBeVisible();
  await advance(page);
  await expect(page.getByText(/mock quota/)).toBeVisible();
  await expect(game(page).locator("#upgrade-screen")).toBeVisible();
  await resume(page).click();
  await expect(page.getByText(/第 2 级 · 已装配/)).toBeVisible();
  expect(calls).toBe(2);
});

test("按原版规则自动战斗至结算并再开一局", async ({ page }, info) => {
  // Stable early defeat, so an endless run cannot time out this test.
  await page.addInitScript(() => {
    if (window !== window.top) {
      let seed = 7;
      Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    }
  });
  let decisions = 0;
  await page.route(endpoint, async route => {
    decisions++;
    const { cards } = JSON.parse(route.request().postDataJSON().messages[1].content.split("\n")[0]);
    const passive = cards.findIndex((c: { id: string }) => ["C02", "C04", "C05", "C16", "C09"].includes(c.id));
    await respond(route, Math.max(0, passive));
  });
  await openGame(page);
  await start(page).click();
  await expect(game(page).locator("#hud")).toBeVisible();
  let count = 0;
  await expect.poll(async () => {
    count = await advance(page);
    return game(page).locator("#end-screen").isVisible();
  }, { intervals: [250], timeout: 45000 }).toBe(true);
  await expect(start(page)).toBeEnabled();
  expect(count).toBeGreaterThan(1);
  expect(decisions).toBe(count);
  await expect(page.getByText(/防线失守 · 坚守/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("end.png"), fullPage: true });
  await clickInGame(page, "#restart-button");
  await expect(game(page).locator("#level-value")).toHaveText("LV. 01");
  await expect(page.getByText("暂无 AI 决策记录")).toBeVisible();
  await expect(pause(page)).toBeVisible();
});

test("八款现有引擎仍可开局、决策及暂停", async ({ page }) => {
  await page.addInitScript(apiKey => {
    localStorage.setItem("ai_arcade_openrouter_config_v1", JSON.stringify({ apiKey }));
  }, key);
  await page.route(endpoint, route => route.fulfill({ json: {
    choices: [{ message: { content: '{"action":"WAIT","reasoning":"原引擎测试"}' } }],
  } }));
  for (const id of ["princeton-td", "sentinel-grid", "crystal-core", "moyu-defense",
    "cordon-fps", "enari-arena", "top-shooter", "doom-dungeon"]) {
    await page.goto("/play/" + id);
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(page.getByPlaceholder("sk-or-v1-...")).toHaveCount(0);
    await start(page).click();
    await expect(page.getByText("原引擎测试").first()).toBeVisible();
    await pause(page).click();
  }
});


test("与同版本未接管的原版画面对照，验证隔离与许可证", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGame(page);
  const frame = page.frames().find(f => f.parentFrame())!;
  expect(await frame.evaluate(() => {
    try { return parent.localStorage.length; } catch { return "isolated"; }
  })).toBe("isolated");
  const license = await page.request.get("/arcade/barrens-outpost.LICENSE.txt");
  expect(await license.text()).toContain("Copyright (c) 2026 Ranzhouhua");
  const { ref } = await (await page.request.get("/arcade/barrens-outpost.json")).json();
  const raw = await page.context().newPage();
  const size = await frame.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  await raw.setViewportSize(size);
  await raw.emulateMedia({ reducedMotion: "reduce" });
  await raw.route("**/reference/*", route => {
    const name = new URL(route.request().url()).pathname.split("/").pop();
    if (name === "host.html") return route.fulfill({
      contentType: "text/html", body: '<iframe sandbox="allow-scripts" style="position:absolute;inset:0;width:100%;height:100%;border:0" src="index.html"></iframe>',
    });
    if (!["index.html", "art.js", "ui.js", "styles.css"].includes(name!)) return route.abort();
    return route.fulfill({ path: ".game-cache/" + ref + "/" + name });
  });
  // Match the viewport, sandbox focus behavior and fractional layout rounding.
  await raw.goto("/reference/host.html");
  const original = raw.frameLocator("iframe");
  await expect(original.locator("#title-screen")).toBeVisible();
  await expect(original.locator(".briefing")).toBeVisible();
  const pixels = (el: HTMLCanvasElement) => el.toDataURL();
  async function capture(host: Page, name: string) {
    const arena = host.frameLocator("iframe").locator("#arena");
    await host.locator("iframe").evaluate(el => el.scrollIntoView({ block: "center" }));
    const box = (await arena.boundingBox())!;
    expect([box.width, box.height]).toEqual([480, 720]);
    return host.screenshot({
      path: info.outputPath(name + ".png"),
      clip: { ...box, x: Math.round(box.x), y: Math.round(box.y) },
    });
  }
  const expected = await capture(raw, "reference");
  const expectedPixels = await original.locator("canvas").evaluate(pixels);
  const actualPixels = await frame.locator("canvas").evaluate(pixels);
  await raw.close();
  const actual = await capture(page, "actual");
  // Compare decoded pixels so browser PNG metadata and anti-aliasing do not affect the test.
  for (const images of [[expectedPixels, actualPixels], [expected, actual].map(b => "data:image/png;base64," + b.toString("base64"))]) {
    const diff = await page.evaluate(async urls => {
      const pixels = await Promise.all(urls.map(async url => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height);
      }));
      const [a,b] = pixels;
      let changed = 0;
      for (let i = 0; i < a.data.length; i += 4) {
        if (Math.max(...[0,1,2].map(offset => Math.abs(a.data[i+offset] - b.data[i+offset]))) > 8) changed++;
      }
      return { sizes: [a.width,a.height,b.width,b.height], changed: changed / (a.width * a.height) };
    }, images);
    await info.attach("Pixel difference", { body: JSON.stringify(diff), contentType: "application/json" });
    expect(diff.sizes.slice(0,2)).toEqual(diff.sizes.slice(2));
    expect(diff.changed).toBeLessThan(0.001);
  }
});

test("没有密钥时不会部署或发送模型请求", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", r => {
    const target = new URL(r.url());
    if (r.method() === "POST" && (target.hostname === "openrouter.ai" || target.pathname === "/api/openrouter")) {
      requests.push(r.url());
    }
  });
  await page.goto(url);
  await expect(start(page)).toBeEnabled();
  await start(page).click();
  await expect(page.getByText(/请先在下方输入/)).toBeVisible();
  await expect(game(page).locator("#title-screen")).toBeVisible();
  expect(requests).toEqual([]);
});


test("通用接口可驱动另一种动作并收到胜利回执", async ({ page }) => {
  // A second adapter uses the real runtime and arena without referencing any outpost globals.
  const { build } = await import("esbuild");
  const { outputFiles } = await build({
    bundle: true,
    write: false,
    stdin: {
      resolveDir: process.cwd(),
      contents: `
        import { installGame } from "./bridge/runtime";
        let status = "idle";
        installGame({
          start() { status = "running"; },
          pause() {},
          reset() { status = "idle"; },
          telemetry() {
            return { status, wave: 1, maxWaves: 1, hp: 5, maxHp: 5, kills: 0,
              score: 0, resourceLabel: "物资", resourceValue: 2, activeDirective: status };
          },
          decision() { return { systemPrompt: "NAVIGATE", state: { exit: "north" } }; },
          execute(order) {
            if (order.action !== "MOVE" || order.direction !== "north") throw Error("unexpected");
            status = "victory";
            return { ok: true, summary: "已抵达出口" };
          }
        });
      `,
    },
  });
  await page.route("**/arcade/barrens-outpost.json", route => route.fulfill({
    json: { html: "<script>" + outputFiles[0].text + "</script>" },
  }));
  await page.route(endpoint, async route => {
    const { messages } = route.request().postDataJSON();
    expect(messages[0].content).toBe("NAVIGATE");
    expect(messages[1].content).toContain("north");
    await route.fulfill({ json: {
      choices: [{ message: { content: '{"action":"MOVE","direction":"north","reasoning":"向北"}' } }],
    } });
  });
  await page.addInitScript(apiKey => {
    if (window === window.top) localStorage.setItem("ai_arcade_openrouter_config_v1", JSON.stringify({ apiKey }));
  }, key);
  await page.goto(url);
  await start(page).click();
  await expect(page.getByText("已抵达出口")).toBeVisible();
  await expect(page.getByText("victory", { exact: true })).toBeVisible();
  await expect(start(page)).toBeEnabled();
});

test("选卡回复截断后只重试一次，同一手牌只执行一次并累计用量", async ({ page }) => {
  const requests: Route[] = [];
  await page.route(endpoint, async route => { requests.push(route); });
  await openGame(page);
  await page.getByLabel("连续托管").uncheck();
  await start(page).click();
  await expect(game(page).locator("#hud")).toBeVisible();
  await advance(page);
  await expect.poll(() => requests.length).toBe(1);
  const first = requests[0].request().postDataJSON();
  expect(first.response_format.type).toBe("json_object");
  await requests[0].fulfill({ json: {
    choices: [{ finish_reason: "length", message: { content: '```json\n{"action":"PICK_CARD","cardIndex' } }],
    usage: { total_tokens: 320 },
  } });
  await expect.poll(() => requests.length).toBe(2);
  const retry = requests[1].request().postDataJSON();
  expect(retry.max_tokens).toBeGreaterThan(first.max_tokens);
  expect(retry.messages[1].content.split("\n")[0]).toEqual(first.messages[1].content.split("\n")[0]);
  await requests[1].fulfill({ json: {
    choices: [{finish_reason: "stop",message:{content:'```json\n{"action":"PICK_CARD","cardIndex":1}\n```'}}],
    usage: {total_tokens:123},
  } });
  await expect(page.getByText(/已自动重试一次 · 第 2 级/)).toBeVisible();
  await expect(page.getByText("443",{exact:true})).toBeVisible();
  await expect(pause(page)).toBeEnabled();
  await advance(page);
  await expect.poll(() => requests.length).toBe(3);
  const cards = await game(page).locator(".card-name").allTextContents();
  for (const i of [2,3]) {
    await expect.poll(() => requests.length).toBe(i+1);
    await requests[i].fulfill({ json: {
      choices: [{ message: {content:'{"unfinished":{"action":"PICK_CARD","cardIndex":1}'} }],
    } });
  }
  await expect(page.getByText(/自动重试一次后仍未成功/)).toBeVisible();
  expect(requests).toHaveLength(4);
  await expect(resume(page)).toBeVisible();
  expect(await game(page).locator(".card-name").allTextContents()).toEqual(cards);
  await resume(page).click();
  await expect.poll(() => requests.length).toBe(5);
  await requests[4].fulfill({status:400,json:{error:{message:"response_format unsupported"}}});
  await expect.poll(() => requests.length).toBe(6);
  expect(requests[5].request().postDataJSON().response_format).toBeUndefined();
  await respond(requests[5],0);
  await expect(page.getByText(/第 3 级 · 已装配/)).toBeVisible();
});

test("连续托管 · 荒原哨站截断和越界选卡均自动接手，原局不中断",async({page})=>{
 let requests=0;
 await page.route(endpoint,r=>++requests===1?r.fulfill({json:{choices:[{finish_reason:"length",message:{content:'{"action":"PICK_CARD","cardIndex":2}'}}],usage:{total_tokens:112}}}):respond(r,9));
 await openGame(page);
 await start(page).click();
 await expect(game(page).locator("#hud")).toBeVisible();
 for(const [i,reason] of ["回复截断","动作无效"].entries()){
   await advance(page);
   await expect(page.getByText("本地决策 · "+reason)).toBeVisible();
   await expect(game(page).locator("#level-value")).toHaveText("LV. 0"+(i+2));
   await expect(pause(page)).toBeVisible();
 }
 expect(requests).toBe(2);
 await pause(page).click();
});
