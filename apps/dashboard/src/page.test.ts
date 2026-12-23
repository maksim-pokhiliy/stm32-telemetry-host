import { fileURLToPath } from "node:url";

import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const THE_DASHBOARD = fileURLToPath(new URL("..", import.meta.url));

const THE_TIME_A_COLD_START_TAKES_IN_MS = 30_000;

const THE_TIME_A_PAGE_TAKES_IN_MS = 10_000;

describe("the page a visitor opens", () => {
  let browser: Browser;
  let server: ViteDevServer;

  beforeAll(async () => {
    server = await createServer({
      root: THE_DASHBOARD,
      logLevel: "error",
      server: { host: "127.0.0.1", port: 0 },
    });
    await server.listen();
    browser = await chromium.launch();
  }, THE_TIME_A_COLD_START_TAKES_IN_MS);

  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  it(
    "starts the application from index.html, styled and without an error",
    async () => {
      const page = await browser.newPage();
      const errors: string[] = [];

      page.on("pageerror", ({ message }) => errors.push(message));
      await page.goto(server.resolvedUrls?.local[0] ?? "");

      const heading = page.getByRole("heading", { level: 1 });

      await heading.waitFor({ timeout: THE_TIME_A_PAGE_TAKES_IN_MS });

      const weight = await heading.evaluate((element) => getComputedStyle(element).fontWeight);

      expect(await page.title()).toBe("STM32 Telemetry");
      expect(weight).toBe("600");
      expect(errors).toStrictEqual([]);
    },
    THE_TIME_A_COLD_START_TAKES_IN_MS,
  );
});
