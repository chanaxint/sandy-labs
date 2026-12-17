import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

/**
 * The owner's daily call list (docs/call-list.md) against a build without Supabase: the pages
 * and the API don't exist for anyone (not found / not configured). The Studio preview shows
 * the list with made-up places, Google's attribution under it, and one-tap outcomes.
 */
test("the call list is hidden while accounts aren't connected", async ({ request }) => {
  for (const path of ["/internal/calls", "/internal/calls/summary", "/internal/calls/queue", "/internal/calls/place/ChIJ_place_0001", "/internal/team", "/internal/customers"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  const today = await request.post("/api/internal/calls/today", { data: {} });
  expect(today.status()).toBe(503);
  expect(await today.json()).toEqual({ error: "not_configured" });
  expect((await request.post("/api/internal/calls/log", { data: { place_id: "ChIJ_place_0001", outcome: "busy" } })).status()).toBe(503);
  expect((await request.get("/api/internal/calls/export")).status()).toBe(503);
  expect((await request.get("/api/internal/calls/board?period=week")).status()).toBe(503);
  expect((await request.post("/api/internal/customers", { data: { workspace_id: "10000000-0000-4000-a000-000000000001", bots: ["assistant"], until: "2027-01-01" } })).status()).toBe(503);
  expect((await request.post("/api/internal/calls/places", { data: { ids: ["ChIJ_place_0001"] } })).status()).toBe(503);
  expect((await request.post("/api/internal/team", { data: { email: "a@example.test", role: "caller" } })).status()).toBe(503);
});

test("a caller's list: tel links, a call-back, the reason for a no, handing over to a closer, Google Maps", async ({ page }) => {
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
  await expect(save).toBeDisabled(); // and how long they talked
  await second.locator("[data-call-minutes-input]").fill("3");
  await save.click();
  await expect(second).toHaveAttribute("data-saved", "no");
  // The first is a call-back due today; "Interested" hands it to a closer with a note.
  await expect(first.locator("[data-callback]")).toBeVisible();
  await expect(first.locator('[data-outcome="meeting_set"]')).toHaveCount(0); // meetings are the closer's
  await first.locator('[data-outcome="interested"]').click();
  await expect(first.locator("[data-call-hand] [data-closer]")).toHaveAttribute("aria-pressed", "true");
  await first.locator("[data-call-hand] textarea").fill("Excel ile sipariş veriyor");
  await first.locator("[data-call-minutes] button[aria-label='+1']").click();
  await first.locator("[data-call-hand] .btn-solid").click();
  await expect(first).toHaveAttribute("data-saved", "interested");
  // "Call back" needs a date.
  const fourth = page.locator('[data-call-row="preview_place_3"]');
  await fourth.locator('[data-outcome="callback"]').click();
  await expect(fourth.locator("[data-call-when] .btn-solid")).toBeDisabled();
  await fourth.locator("[data-call-when] button[aria-pressed]").first().click();
  await fourth.locator("[data-call-minutes-input]").fill("1,5");
  await fourth.locator("[data-call-when] .btn-solid").click();
  await expect(fourth).toHaveAttribute("data-saved", "callback");
  // "Don't call again" asks once more; then it can't be changed.
  const third = page.locator('[data-call-row="preview_place_2"]');
  await third.locator('[data-outcome="do_not_call"]').click();
  await third.locator("[data-call-minutes-input]").fill("1");
  await third.locator("[data-call-refuse] .btn-solid").click();
  await expect(third).toHaveAttribute("data-saved", "do_not_call");
  await expect(third.locator("[data-call-saved] button")).toHaveCount(0);
  // "Your day": what is left on the list goes down with every saved call.
  await expect(page.locator('[data-my-day-cell="left"] dd')).toHaveText("1");
  expect(errors).toEqual([]);
});

test("the leaderboard: everyone's calls, most first, today or this week; on a phone it folds into one line", async ({ page, isMobile }) => {
  const errors = collectErrors(page);
  await page.goto("/studio/calls");
  const board = page.locator("[data-board]").filter({ visible: true });
  if (isMobile) {
    const strip = page.locator("[data-board-strip]");
    await expect(strip.locator("summary")).toContainText("27");
    await strip.locator("summary").click();
  }
  const rows = board.locator("[data-board-row]");
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toHaveAttribute("data-board-row", "Mert");
  await expect(board.locator('[aria-current="true"]')).toHaveAttribute("data-board-row", "Ayşe");
  const calls = await rows.evaluateAll((els) => els.map((e) => Number(e.querySelector(".text-right span")?.textContent)));
  expect(calls).toEqual([...calls].sort((a, b) => b - a));
  await page.locator('[data-board-period="week"]').filter({ visible: true }).click();
  await expect(rows.first()).toContainText("143");
  await expect(page.locator('[data-my-day-cell="calls"] dd')).toHaveText("27"); // "Your day" stays today
  expect(errors).toEqual([]);
});

test("the closer queue: who handed it over, the history, details on request, the meeting and the notes", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/studio/calls?view=queue");
  const first = page.locator('[data-call-row="preview_place_0"]');
  await expect(first.locator("[data-history]")).toContainText("Excel");
  await expect(first).toContainText("Ayşe");
  await expect(first.locator("[data-call-tel]")).toBeVisible();
  await expect(first.locator('[data-outcome="interested"]')).toHaveCount(0);
  await first.locator('[data-outcome="meeting_set"]').click();
  await first.locator("[data-call-when] button[aria-pressed]").first().click();
  await first.locator("[data-call-minutes-input]").fill("12");
  await first.locator("[data-call-when] .btn-solid").click();
  await expect(first.locator("[data-discovery]")).toBeVisible();
  const second = page.locator('[data-call-row="preview_place_1"]');
  await second.locator('[data-outcome="lost"]').click();
  await expect(second.locator("[data-call-no] .btn-solid")).toBeDisabled();
  expect(errors).toEqual([]);
});

test("the manager's numbers and team", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/studio/calls?view=summary");
  await expect(page.locator("[data-internal-nav] a")).toHaveCount(5);
  await page.locator('[data-period="month"]').click();
  for (const name of ["Ayşe", "Mert", "Selin", "Deniz"]) await expect(page.locator(`[data-person="${name}"]`).first()).toBeVisible();
  await expect(page.locator("[data-call-summary]")).toBeVisible();
  await page.goto("/studio/calls?view=team");
  await expect(page.locator("[data-member]")).toHaveCount(5);
  // The manager can't take themselves off or change their own role.
  await expect(page.locator('[data-member="sahip@ornek.example"] [data-member-toggle]')).toHaveCount(0);
  await expect(page.locator('[data-member="sahip@ornek.example"] [data-member-role]')).toBeDisabled();
  expect(errors).toEqual([]);
});

test("the manager's customers: where each brand stands, its bots opened by hand until a day", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/studio/calls?view=customers");
  await expect(page.locator('[data-internal-nav] a[aria-current="page"]')).toHaveAttribute("href", "/internal/customers");
  const items = page.locator("[data-customer]");
  await expect(items).toHaveCount(4);
  await expect(page.locator('[data-customer="Ekin Gıda"]')).toHaveAttribute("data-access", "manual");
  await expect(page.locator('[data-customer="Konak Diş"]')).toHaveAttribute("data-access", "trial_over");
  await page.getByLabel(/Search brand|Marka ya da/).fill("konak");
  await expect(items).toHaveCount(1);
  const konak = items.first();
  await konak.locator("[data-customer-open]").click();
  // What they set up is ticked to start with; a package button sets its bots.
  await expect(konak.locator('[data-grant-bot="assistant"]')).toBeChecked();
  await konak.locator('[data-grant-package="bots-money"]').click();
  await expect(konak.locator('[data-grant-bot="invoices"]')).toBeChecked();
  await expect(konak.locator('[data-grant-bot="assistant"]')).not.toBeChecked();
  await expect(konak.locator('[data-grant-package="bots-money"]')).toHaveAttribute("aria-pressed", "true");
  await konak.locator('[data-grant-bot="assistant"]').check();
  await expect(konak.locator('[data-grant-package="bots-money"]')).toHaveAttribute("aria-pressed", "false");
  await konak.locator("[data-grant-save]").click();
  await expect(konak.locator("[data-grant-done]")).toBeVisible();
  expect(errors).toEqual([]);
});
