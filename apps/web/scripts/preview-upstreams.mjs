import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";

// Capture native boards during sample play in a disposable browser.
// The seeded food sequence is a preview fixture only. No service or API key is needed.
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
const shots = {
  "emoji-minesweeper": ["#map", 460, 0],
  sudokuflow: [".sudoku-board", 584, 0],
  "classic-snake": ["canvas", 400, 70],
  "brick-breaker": [".grid", 588, 0],
  "four-in-row": ["#board", 510, 40],
};
try {
  await mkdir("public/previews", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1060, height: 900 }, deviceScaleFactor: 1.5 });
  await page.route("**/*", (route) =>
    route.request().url() === "http://localhost/preview"
      ? route.fulfill({
          contentType: "text/html",
          body: '<iframe style="border:0" width="1024" height="878" sandbox="allow-scripts"></iframe>',
        })
      : route.abort(),
  );
  await page.addInitScript(() => {
    if (window === top) return;
    let seed = 88;
    Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  });
  for (const [id, [selector, width, offset]] of Object.entries(shots)) {
    await page.goto("http://localhost/preview");
    const { html } = JSON.parse(await readFile("public/arcade/" + id + ".json", "utf8"));
    await page.locator("iframe").evaluate((el, h) => (el.srcdoc = h), html);
    const board = page.frameLocator("iframe").locator(selector);
    await board.waitFor();
    const frame = page.frames()[1];
    await frame.evaluate((id) => {
      if (id === "four-in-row") {
        const row = document.querySelectorAll("#board tr:first-child button");
        for (const i of [3, 2, 3, 3, 4, 5, 2, 1, 2, 2, 4, 5, 1, 4]) row[i].click();
      }
      if (id === "emoji-minesweeper") {
        for (const n of [55, 20, 62, 16]) {
          if (document.querySelectorAll(".unmasked").length > 34) break;
          document.querySelectorAll(".cell")[n].dispatchEvent(new MouseEvent("click", { view: window }));
        }
      }
      if (id === "classic-snake") {
        const food = [
          3, 20, 5, 20, 6, 20, 7, 20, 8, 20, 8, 19, 8, 18, 8, 17, 9, 17, 10, 17, 11, 17, 12, 17, 13, 17, 15,
          20,
        ].map((n, i) => n / (i % 2 ? 29 : 19));
        const random = Math.random;
        Math.random = () => food.shift() ?? random();
        window.createFood();
        for (const [key, n] of [
          [39, 8],
          [38, 3],
          [39, 5],
        ]) {
          window.changeDirection({ which: key });
          for (let i = 0; i < n; i++) window.createGameArea();
        }
        Math.random = random;
      }
    }, id);
    if (id === "brick-breaker") await frame.evaluate("for(let i=0;i<46;i++)moveBall()");
    const rect = await board.boundingBox();
    const height = Math.round(width * 0.65);
    await page.screenshot({
      type: "jpeg",
      quality: 92,
      path: "public/previews/" + id + ".jpg",
      clip: {
        x: Math.round(rect.x + (rect.width - width) / 2),
        y: Math.round(rect.y + (rect.height - height) / 2) + offset,
        width,
        height,
      },
    });
  }
} finally {
  await browser.close();
}
