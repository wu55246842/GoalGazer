import { test, expect, type Page, type Route } from "@playwright/test";
import specs from "../lib/upstreams.json";
const api = "https://openrouter.ai/api/v1/chat/completions";
const game = (page: Page) => page.frameLocator("iframe");
const start = (page: Page) => page.getByRole("button", { name: "启动 AI 自动游玩" });
const pause = (page: Page) => page.getByRole("button", { name: "暂停 AI 托管" });
const resume = (page: Page) => page.getByRole("button", { name: "继续 AI 托管" });
const state = (route: Route) => {
  const content = route.request().postDataJSON().messages[1].content;
  return JSON.parse((typeof content === "string" ? content : content[0].text).split("\n")[0]);
};
const reply = (route: Route, action: Record<string, unknown>) =>
  route.fulfill({
    json: {
      choices: [{ message: { content: JSON.stringify(action) }, finish_reason: "stop" }],
      usage: { total_tokens: 45 },
    },
  });
test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.**/**", (r) => r.abort());
  await page.route("https://openrouter.ai/**", (r) => r.abort());
  await page.route("**/api/openrouter", (r) => r.abort());
  await page.addInitScript(() => {
    if (window === top)
      localStorage.setItem(
        "ai_arcade_openrouter_config_v1",
        JSON.stringify({ apiKey: "test-only", visionEnabled: true }),
      );
  });
  page.on("pageerror", (e) => {
    throw e;
  });
});

test("开源分区、许可、原版控件及移动端布局", async ({ page }, info) => {
  const checks = {
    "emoji-minesweeper": ["logic", ".cell", 100],
    sudokuflow: ["logic", ".sudoku-cell", 81],
    "classic-snake": ["arcade", "#gameArea", 1],
    "brick-breaker": ["arcade", ".block", 15],
    "four-in-row": ["tabletop", "#board button", 42],
  } as const;
  await page.setViewportSize({ width: 360, height: 820 });
  for (const [id, spec] of Object.entries(specs)) {
    const [slug, selector, count] = checks[id as keyof typeof checks];
    await page.goto("/category/" + slug);
    await page
      .locator('a[href="/zh/play/' + id + '"]')
      .last()
      .click();
    await expect(start(page)).toBeEnabled({ timeout: 10000 });
    await expect(game(page).locator(selector)).toHaveCount(count);
    await expect(page.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
    await expect(
      page.locator('a[href="https://github.com/' + spec.repo + "/tree/" + spec.ref + '"]'),
    ).toBeVisible();
    const license = await page.request.get("/arcade/" + id + ".LICENSE.txt");
    expect(await license.text()).toContain("MIT License");
    const child = page.frames().find((f) => f.parentFrame())!;
    expect(await child.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      1,
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      1,
    );
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(id + "-mobile.png") });
    if (id === "sudokuflow") {
      const last = await game(page).locator(".sudoku-cell").last().boundingBox();
      expect(last!.x + last!.width).toBeLessThan(360);
    }
  }
});

test("扫雷只提供可见数字，能揭开、插旗和暂停恢复", async ({ page }) => {
  const held: Route[] = [];
  await page.route(api, async (r) => {
    held.push(r);
  });
  await page.goto("/play/emoji-minesweeper");
  await start(page).click();
  await expect.poll(() => held.length).toBe(1);
  const first = state(held[0]);
  expect(first.board.flat()).toEqual(Array(100).fill("?"));
  expect(Object.keys(first).sort()).toEqual(["board", "bombs"]);
  await reply(held[0], { action: "OPEN", row: 5, col: 5 });
  await expect.poll(() => held.length).toBe(2);
  const second = state(held[1]);
  expect(typeof second.board[4][4]).toBe("number");
  const index = second.board.flat().indexOf("?");
  expect(index).toBeGreaterThanOrEqual(0);
  await reply(held[1], { action: "FLAG", row: Math.floor(index / 10) + 1, col: (index % 10) + 1 });
  await expect(game(page).locator("#bombs-left")).toHaveText("9/10");
  await pause(page).click();
  const old = await game(page).locator("#timer").textContent();
  await page.waitForTimeout(300);
  await expect(game(page).locator("#timer")).toHaveText(old!);
  const before = held.length;
  await resume(page).click();
  await expect.poll(() => held.length).toBe(before + 1);
  expect(state(held.at(-1)!).board.flat()[index]).toBe("F");
  await page.getByTitle("重置对局").click();
  await expect(start(page)).toBeEnabled();
  await expect(game(page).locator(".unmasked")).toHaveCount(0);
  await expect(game(page).locator("#bombs-left")).toHaveText("10/10");
});

// Solve only the publicly presented puzzle in the intercepted request.
function solve(board: number[]): boolean {
  let cell = -1,
    options: number[] = [];
  for (let i = 0; i < 81; i++) {
    if (board[i]) continue;
    const seen = board.filter(
      (_, k) =>
        Math.floor(k / 9) === Math.floor(i / 9) ||
        k % 9 === i % 9 ||
        (Math.floor(k / 27) === Math.floor(i / 27) && Math.floor((k % 9) / 3) === Math.floor((i % 9) / 3)),
    );
    const possible = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !seen.includes(n));
    if (!possible.length) return false;
    if (cell < 0 || possible.length < options.length) {
      cell = i;
      options = possible;
    }
  }
  if (cell < 0) return true;
  for (const n of options) {
    board[cell] = n;
    if (solve(board)) return true;
  }
  board[cell] = 0;
  return false;
}

test("数独保留原版固定格并通过原生流程结算", async ({ page }) => {
  let result: number[] = [];
  let calls = 0;
  await page.route(api, async (route) => {
    const s = state(route);
    expect(s.solution).toBeUndefined();
    const board: number[] = s.board.flat();
    if (!calls) {
      result = board.slice();
      expect(solve(result)).toBeTruthy();
    }
    const edits = board
      .flatMap((v, i) => (v ? [] : [[Math.floor(i / 9) + 1, (i % 9) + 1, result[i]]]))
      .slice(0, 9);
    calls++;
    await reply(route, { action: "FILL", edits });
  });
  await page.goto("/play/sudokuflow");
  await start(page).click();
  await expect(game(page).locator("#completion-modal")).toBeVisible({ timeout: 20000 });
  await expect(start(page)).toBeEnabled();
  expect(calls).toBeGreaterThan(3);
  await page.getByTitle("重置对局").click();
  await expect(game(page).locator(".sudoku-cell")).toHaveCount(81);
  await expect(game(page).locator("#completion-modal")).toBeHidden();
});

test("四子连线双边轮换、原生胜利和新局隔离", async ({ page }) => {
  let moves = 0;
  await page.route(api, async (route) => {
    const s = state(route);
    expect(s.side).toBe((moves % 7) % 2 ? "red" : "black");
    expect(s.board.flat().filter(Boolean)).toHaveLength(moves % 7);
    if (moves === 7) {
      moves++;
      return;
    }
    await reply(route, { action: "DROP", column: moves++ % 2 ? 2 : 1 });
  });
  await page.goto("/play/four-in-row");
  await start(page).click();
  await expect(game(page).locator("#play-again")).toHaveClass(/show/, { timeout: 16000 });
  await expect(game(page).locator("button.black")).toHaveCount(4);
  await expect(game(page).locator("button.red")).toHaveCount(3);
  await expect(start(page)).toBeEnabled();
  await start(page).click();
  await expect.poll(() => moves).toBe(8);
  await pause(page).click();
  await expect(game(page).locator("button.black")).toHaveCount(0);
});

test("贪吃蛇按指定步数推进，等待、越界及重置", async ({ page }) => {
  const held: Route[] = [];
  await page.route(api, async (route) => {
    held.push(route);
  });
  await page.goto("/play/classic-snake");
  await start(page).click();
  await expect.poll(() => held.length).toBe(1);
  expect(held[0].request().postDataJSON().messages[1].content[1].image_url.url).toContain("data:image/jpeg");
  expect(state(held[0]).snake[0]).toEqual({ x: 0, y: 20 });
  await reply(held[0], { action: "STEER", direction: "right", steps: 1 });
  await expect.poll(() => held.length).toBe(2);
  expect(state(held[1]).snake[0]).toEqual({ x: 1, y: 20 });
  await reply(held[1], { action: "STEER", direction: "down", steps: 12 });
  await expect.poll(() => held.length > 2 || start(page).isVisible()).toBeTruthy();
  if (held.length === 3) await reply(held[2], { action: "STEER", direction: "down", steps: 12 });
  await expect(page.getByText(/碰撞结束/)).toBeVisible();
  await page.getByTitle("重置对局").click();
  await expect(start(page)).toBeEnabled();
  await expect(game(page).locator("canvas")).toBeVisible();
});

test("打砖块沿原版轨迹飞行，等待时冻结并在漏接后结束", async ({ page }) => {
  const held: Route[] = [];
  await page.route(api, async (route) => {
    held.push(route);
  });
  await page.goto("/play/brick-breaker");
  await start(page).click();
  await expect.poll(() => held.length).toBe(1);
  expect(state(held[0]).bricks).toHaveLength(15);
  await reply(held[0], { action: "PADDLE", x: 230 });
  await expect.poll(() => held.length, { timeout: 15500 }).toBe(2);
  const second = state(held[1]);
  expect(second.bricks.length).toBeLessThan(15);
  const ball = game(page).locator(".ball");
  const style = await ball.getAttribute("style");
  await page.waitForTimeout(250);
  expect(await ball.getAttribute("style")).toBe(style);
  await reply(held[1], { action: "PADDLE", x: second.ball[0] > 265 ? 10 : 450 });
  await expect(game(page).locator(".score")).toContainText("LOOOOSER", { timeout: 6000 });
  await expect(start(page)).toBeEnabled();
});
