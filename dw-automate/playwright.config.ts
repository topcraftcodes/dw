import { defineConfig, devices } from "@playwright/test";
import path from "path";

/**
 * DW Concert App — Playwright e2e configuration.
 *
 * System under test:
 *   Web  (Next.js): http://localhost:3000
 *   API  (NestJS):  http://localhost:3001
 *   DB   (Postgres): already up on :5432 (docker container dw-postgres)
 *
 * Both servers are started automatically via webServer[] with
 * reuseExistingServer: true — if you have them running already the suite
 * will reuse them and skip the boot wait.
 *
 * Manual start (if webServer causes issues):
 *   cd dw-api  && npm run start:dev   # starts on :3001
 *   cd dw-web  && NEXT_PUBLIC_API_URL=http://localhost:3001 npm run dev  # :3000
 */

const DW_API_DIR = path.resolve(__dirname, "../dw-api");
const DW_WEB_DIR = path.resolve(__dirname, "../dw-web");

export default defineConfig({
  testDir: "./tests",
  // Warm the stack (wait + prime routes/DB pool) before any test so the first
  // test never pays cold-start latency — eliminates the post-restart flakiness.
  globalSetup: "./tests/global-setup.ts",
  fullyParallel: false, // auth tests share DB state; run serially to avoid races
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["html", { open: "never" }], ["list"]],

  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    // Each test gets a fresh browser context by default — localStorage is isolated.
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  webServer: [
    {
      // NestJS API — must start first (web depends on it)
      command: "npm run start:dev",
      cwd: DW_API_DIR,
      url: "http://localhost:3001",
      reuseExistingServer: true,
      timeout: 60_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      // Next.js web
      command: "npm run dev",
      cwd: DW_WEB_DIR,
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 90_000,
      stdout: "ignore",
      stderr: "pipe",
      env: {
        NEXT_PUBLIC_API_URL: "http://localhost:3001",
      },
    },
  ],
});
