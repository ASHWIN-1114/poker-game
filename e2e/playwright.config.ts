// `npm run e2e`: browser tests in e2e/*.spec.ts. Starts `npm run dev` unless a client already
// runs on 5173 (or set BASE_URL, e.g. http://localhost:5175 for your own dev pair, runbook step 6).
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, defineConfig } from "@playwright/test";

/** Playwright's own Chromium if it is downloaded; otherwise any cached build (PW_CHROMIUM wins). */
function chromePath(): string | undefined {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM;
  if (existsSync(chromium.executablePath())) return undefined;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), "AppData", "Local", "ms-playwright");
  if (!existsSync(root)) return undefined;
  const builds = readdirSync(root)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)));
  for (const b of builds) {
    for (const exe of ["chrome-win64/chrome.exe", "chrome-win/chrome.exe", "chrome-linux64/chrome", "chrome-linux/chrome"]) {
      if (existsSync(join(root, b, exe))) return join(root, b, exe);
    }
  }
  return undefined;
}

const BASE_URL = process.env.BASE_URL ?? "http://localhost:5173";

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "../test-results",
  timeout: 240_000,
  workers: 1, // several WebGL contexts at once make the software renderer crawl
  reporter: [["list"], ["html", { outputFolder: "../playwright-report", open: "never" }]],
  use: {
    baseURL: BASE_URL,
    launchOptions: { executablePath: chromePath(), args: process.env.PW_GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] },
  },
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npm run dev", cwd: "..", url: BASE_URL, reuseExistingServer: true, timeout: 120_000 },
});
