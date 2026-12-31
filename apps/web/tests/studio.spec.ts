import { test, expect } from "@playwright/test";
import solutions from "../studio/solutions.json";

test("manual to AI handoff and victory", async ({ page }) => {
  const seq = solutions.quarry.split(",");
  await page.addInitScript(() => {
    if (window === top)
      localStorage.setItem(
        "ai_arcade_openrouter_config_v1",
        JSON.stringify({ apiKey: "mock-only", visionEnabled: false }),
      );
  });
  await page.route("**/api/openrouter", (r) => r.abort());
  await page.route("https://openrouter.ai/**", async (r) => {
    const payload = r.request().postDataJSON().messages[1].content;
    const state = JSON.parse((typeof payload === "string" ? payload : payload[0].text).split("\n")[0]);
    const move = state.legalMoves.find((m: { id: string }) => m.id === seq[0]);
    expect(move).toBeTruthy();
    seq.shift();
    await r.fulfill({
      json: {
        choices: [{ message: { content: JSON.stringify({ ...move, reasoning: "test" }) } }],
        usage: { total_tokens: 10 },
      },
    });
  });
  await page.goto("/zh/play/quarry");
  const frame = page.frameLocator("iframe");
  await frame.getByRole("button", { name: "#" + seq.shift(), exact: true }).click();
  await frame.locator("header button").click();
  await expect(frame.locator("#result")).toHaveAttribute("data-phase", "victory", { timeout: 28000 });
  expect(seq).toHaveLength(0);
});

test("retired links keep language and lead to playable games", async ({ request }) => {
  for (const [from, to] of Object.entries({
    "emoji-minesweeper": "quarry",
    sudokuflow: "locksmith",
    "classic-snake": "dragon",
    "brick-breaker": "meteor",
    "four-in-row": "lotus",
  }))
    for (const lang of ["", "/zh", "/ja", "/ko", "/de", "/fr"]) {
      const response = await request.get(lang + "/play/" + from, { maxRedirects: 0 });
      expect(response.status()).toBe(308);
      expect(response.headers().location).toContain(lang + "/play/" + to);
    }
});

for (const id of Object.keys(solutions)) {
  test("manual start and reset · " + id, async ({ page }) => {
    page.on("pageerror", (e) => {
      throw e;
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/zh/play/" + id);
    const frame = page.frameLocator("iframe");
    const controls = frame.locator("#manual button");
    await expect(controls.first()).toBeEnabled();
    await expect(frame.locator("canvas")).toBeVisible();
    await controls.nth(id === "gravity" ? 1 : 0).click();
    await expect(frame.locator("#result")).toHaveAttribute("data-phase", "running");
    await frame.getByRole("button", { name: "撤销一步" }).click();
    await expect(frame.locator("#result")).toHaveAttribute("data-phase", "idle");
    await controls.nth(id === "gravity" ? 1 : 0).click();
    await controls.last().click();
    await expect(frame.locator("#result")).toHaveAttribute("data-phase", "idle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}
