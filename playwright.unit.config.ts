import { defineConfig } from "@playwright/test";

/**
 * Unit tests (tests/unit): plain Node, no browser and no web server. They cover the agent
 * system (lib/agents, lib/ai) with an in-memory BrandStore and a scripted fake provider;
 * no real model API is called.
 *
 *   npx playwright test --config playwright.unit.config.ts
 */
export default defineConfig({
  testDir: "tests/unit",
  timeout: 15_000,
  fullyParallel: true,
  reporter: [["list"]],
});
