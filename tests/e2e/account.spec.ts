import { expect, test } from "@playwright/test";
import { collectErrors, openHome } from "./helpers";

/**
 * The account pages against a build WITHOUT Supabase settings: every page says plainly
 * that accounts aren't connected yet (no sign-in form, no sample data), the e-mail link
 * callback never sends anyone to another site, and the start flow's summary is honest
 * about saving to an account.
 */

const accountPages = ["/auth/sign-in", "/auth/sign-up", "/auth/check-email", "/auth/reset", "/auth/update-password", "/dashboard", "/workspace/x"];

for (const lang of ["en", "tr"] as const) {
  test(`account pages show the not-connected state (${lang})`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript((l) => localStorage.setItem("sandy-lang", l), lang);
    for (const path of accountPages) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      const state = page.locator('[data-account-state="not-connected"]');
      await expect(state, path).toBeVisible();
      await expect(page.locator("h1"), path).toHaveText(lang === "en" ? "Accounts open soon." : "Hesaplar yakında açılıyor.");
      // Nothing that pretends to work: no credential fields, no workspace data.
      await expect(page.locator('input[type="password"], input[type="email"]'), path).toHaveCount(0);
      await expect(page.locator('a[href^="/workspace/"]'), path).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}

test("the e-mail link callback only follows paths on this site", async ({ request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const cases: [string, string][] = [
    ["https://evil.example/steal", "/dashboard"],
    ["//evil.example/steal", "/dashboard"],
    ["/\\evil.example", "/dashboard"],
    ["javascript:alert(1)", "/dashboard"],
    ["/workspace/abc?tab=plan", "/workspace/abc?tab=plan"],
  ];
  for (const [next, expected] of cases) {
    const res = await request.get(`/auth/callback?next=${encodeURIComponent(next)}&code=whatever`, { maxRedirects: 0 });
    expect(res.status(), next).toBeGreaterThanOrEqual(300);
    expect(res.status(), next).toBeLessThan(400);
    const location = new URL(res.headers()["location"], origin);
    expect(location.origin, next).toBe(origin);
    expect(location.pathname, next).toBe("/auth/sign-in");
    expect(location.searchParams.get("next"), next).toBe(expected);
  }
});

test("the account API answers not_configured without Supabase", async ({ request }) => {
  const draft = await request.post("/api/start-draft", { data: { draft: {}, lang: "en" } });
  expect(draft.status()).toBe(503);
  expect(await draft.json()).toEqual({ error: "not_configured" });
  const session = await request.get("/api/account/session");
  expect(await session.json()).toEqual({ configured: false, signedIn: false });
  const assistant = await request.post("/api/workspaces/00000000-0000-4000-8000-000000000000/assistant", { data: { message: "hi" } });
  expect(assistant.status()).toBe(503);
});

test("the start-flow summary is honest about saving to an account", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en", "#create");
  await expect(page.locator("html")).toHaveClass(/create-mode/, { timeout: 20_000 });
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('input[name="sector"]').first().check({ force: true });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Just one service" }).click();
  await page.locator('input[name="plan-single"][value="presence"]').check({ force: true });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#dream-field").fill("A calm coastal brand for travellers.");
  await page.getByRole("button", { name: "Continue" }).click();

  const save = page.locator('[data-save-account="not-connected"]');
  await expect(save).toBeVisible();
  await expect(save).toContainText("Save to my account");
  await expect(save).toContainText("accounts aren't connected");
  // No button or link that would pretend to save anywhere.
  await expect(save.locator("button, a")).toHaveCount(0);
  expect(errors).toEqual([]);
});
