import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests against the production build (`npm run test:e2e` builds, starts it on
 * port 3100 and runs them). Chromium only: the journey's film is decoded with WebCodecs.
 * The Studio test password below exists only for this test server.
 * The journey's test hooks (`?debug`, window.__journey…) exist only in a build made with
 * NEXT_PUBLIC_TEST_HOOKS=1, as `npm run test:e2e` makes it. `npm run test:e2e:prod` builds
 * without them and runs tests/e2e/production.spec.ts (PROD_CHECK=1), which checks they're gone.
 */
const port = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  webServer: {
    command: `npm run start -- -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { STUDIO_PASSWORD: "e2e-studio-password" },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
  ],
});
