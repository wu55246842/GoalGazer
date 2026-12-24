import { defineConfig } from "@playwright/test";

const live = process.env.GOALGAZER_LIVE === "1";

export default defineConfig({
  outputDir: live ? "test-results/live" : "test-results/local",
  testDir: "./tests",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: live ? "https://goalgazer.xyz" : "http://127.0.0.1:3278",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
  },
  webServer: live ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 --port 3278",
    url: "http://127.0.0.1:3278",
    timeout: 30000,
  },
});
