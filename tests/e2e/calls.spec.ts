import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

/**
 * The owner's daily call list (docs/call-list.md) against a build without Supabase: the pages
 * and the API don't exist for anyone (not found / not configured). The Studio preview shows
 * the list with made-up places, Google's attribution under it, and one-tap outcomes.
 */
test("the call list is hidden while accounts aren't connected", async ({ request }) => {
  for (const path of ["/internal/calls", "/internal/calls/summary"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  const today = await request.post("/api/internal/calls/today", { data: {} });
  expect(today.status()).toBe(503);
  expect(await today.json()).toEqual({ error: "not_configured" });
  expect((await request.post("/api/internal/calls/log", { data: { place_id: "ChIJ_place_0001", outcome: "busy" } })).status()).toBe(503);
  expect((await request.get("/api/internal/calls/export")).status()).toBe(503);
});

test("the preview: tel links, outcomes, the reason for a no, the discovery notes, Google Maps", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/studio/calls");
  const first = page.locator('[data-call-row="preview_place_0"]');
  await expect(first.locator("[data-call-tel]")).toHaveAttribute("href", "tel:+900000000000");
  await expect(page.locator("[data-google-attribution]")).toContainText("Google Maps");
  // A "no" needs its reason.
  const second = page.locator('[data-call-row="preview_place_1"]');
  await second.locator('[data-outcome="no"]').click();
  const save = second.locator("[data-call-no] .btn-solid");
  await expect(save).toBeDisabled();
  await second.locator("[data-call-no] button[aria-pressed]").first().click();
  await save.click();
  await expect(second).toHaveAttribute("data-saved", "no");
  // A meeting opens the discovery notes.
  await first.locator('[data-outcome="meeting_set"]').click();
  await first.locator("[data-call-meeting] .btn-solid").click();
  await expect(first.locator("[data-discovery]")).toBeVisible();
  // "Don't call again" asks once more; then it can't be changed.
  const third = page.locator('[data-call-row="preview_place_2"]');
  await third.locator('[data-outcome="do_not_call"]').click();
  await third.locator("[data-call-refuse] .btn-solid").click();
  await expect(third).toHaveAttribute("data-saved", "do_not_call");
  await expect(third.locator("[data-call-saved] button")).toHaveCount(0);
  expect(errors).toEqual([]);
});
