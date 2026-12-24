import { chromium } from "@playwright/test";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

// Export the game's own first frame. Run after npm run games, not during deployment.
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
try {
  await mkdir("public/previews", { recursive: true });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  for (const file of await readdir("public/arcade")) {
    if (!file.endsWith(".json")) continue;
    const { html, ref } = JSON.parse(await readFile("public/arcade/" + file, "utf8"));
    if (ref) continue;
    await page.goto("about:blank");
    await page.setContent(html);
    const canvas = page.locator("canvas");
    const webp = await canvas.evaluate((el) => el.toDataURL("image/webp", 0.84));
    await writeFile(
      "public/previews/" + file.replace(".json", ".webp"),
      Buffer.from(webp.split(",")[1], "base64"),
    );
  }
} finally {
  await browser.close();
}
