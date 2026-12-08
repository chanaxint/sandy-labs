import { expect, test } from "@playwright/test";

/**
 * A production build (made WITHOUT NEXT_PUBLIC_TEST_HOOKS) carries no test hooks: no
 * window.__journey / __jump / __pace and no tuning panel, even with `?debug` in the URL.
 * Runs only with PROD_CHECK=1 (`npm run test:e2e:prod`): the regular e2e build has the
 * hooks on purpose, so these checks are skipped there.
 */
test.skip(process.env.PROD_CHECK !== "1", "Only against a build without test hooks (PROD_CHECK=1).");

test("no journey test hooks or debug panel in production, even with ?debug", async ({ page }) => {
  await page.goto("/?debug");
  await page.waitForLoadState("load");
  // Give the client components time to mount and run their effects.
  await page.waitForTimeout(2500);
  const globals = await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    return { journey: typeof w.__journey, jump: typeof w.__jump, pace: typeof w.__pace };
  });
  expect(globals).toEqual({ journey: "undefined", jump: "undefined", pace: "undefined" });
  await expect(page.locator("[data-journey-debug]")).toHaveCount(0);
});
