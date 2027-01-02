import { existsSync, readFileSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

import { CORREIO, getSiteEnv, SITE } from "./tests/site/ambiente";

/* Testes que usam o site como um cliente: ver docs/testes-no-browser.md. */
const PRICES = "tests/site/.precos.json";
const prices = existsSync(PRICES)
  ? JSON.parse(readFileSync(PRICES, "utf8"))
  : { featured: "price_destaque", premium: "price_premium" };

export default defineConfig({
  testDir: "tests/site",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: SITE,
    locale: "pt-PT",
    screenshot: "only-on-failure",
    trace: process.env.CI ? "retain-on-failure" : "off"
  },
  webServer: [
    { command: "yarn tsx tests/site/correio.ts", url: CORREIO },
    {
      command: "yarn next start -p 3100",
      url: SITE,
      stdout: "pipe",
      env: {
        ...getSiteEnv(prices),
        NODE_OPTIONS: `--import ${process.cwd()}/tests/site/rede-segura.mjs`
      }
    }
  ]
});
