import { defineConfig } from "@playwright/test";
import fs from "node:fs";

const PORT = Number(process.env.PORT) || 4173;
const remote = (process.env.BASE_URL || "").trim();
const baseURL = remote
  ? (remote.endsWith("/") ? remote : remote + "/")
  : "http://127.0.0.1:" + PORT + "/hsk4-chinese-lessons/";

// Browser resolution: PW_CHANNEL, then system Google Chrome, then PW_EXECUTABLE_PATH,
// otherwise Playwright's bundled Chromium (needs "npx playwright install chromium").
function browserUse() {
  if (process.env.PW_CHANNEL) return { channel: process.env.PW_CHANNEL };
  const candidates = ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/opt/google/chrome/chrome"];
  const onPath = (process.env.PATH || "").split(":").some((dir) => dir && fs.existsSync(dir + "/google-chrome"));
  if (candidates.some((p) => fs.existsSync(p)) || onPath) return { channel: "chrome" };
  if (process.env.PW_EXECUTABLE_PATH) return { launchOptions: { executablePath: process.env.PW_EXECUTABLE_PATH } };
  return {};
}

const browser = browserUse();
const mobile = (width, height) => ({
  viewport: { width, height },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2
});

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  retries: 0,
  failOnFlakyTests: true,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    ...browser,
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [
    {
      name: "desktop-1280",
      use: { viewport: { width: 1280, height: 800 } }
    },
    {
      name: "mobile-390",
      grep: /@mobile/,
      use: mobile(390, 844)
    },
    {
      name: "mobile-320",
      grep: /@small/,
      use: mobile(320, 640)
    }
  ],
  webServer: remote
    ? undefined
    : {
        command: "node tests/serve.mjs",
        url: baseURL,
        reuseExistingServer: false,
        env: { PORT: String(PORT) }
      }
});
