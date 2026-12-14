import { expect, test } from "@playwright/test";
import { collectErrors, openHome } from "./helpers";

/**
 * The account pages against a build WITHOUT Supabase settings: every page says plainly
 * that accounts aren't connected yet (no sign-in form, no sample data), the e-mail link
 * callback never sends anyone to another site, and the start flow's end is honest
 * about saving to an account.
 */

const ws = "/workspace/00000000-0000-4000-8000-000000000000";
const accountPages = [
  "/auth/sign-in",
  "/auth/sign-up",
  "/auth/check-email",
  "/auth/reset",
  "/auth/update-password",
  "/dashboard",
  "/workspace/x",
  `${ws}/bots`,
  `${ws}/bots/invoices`,
  `${ws}/bots/assistant`,
  `${ws}/bots/collections`,
  `${ws}/bots/knowledge`,
  `${ws}/bots/subscribe?offer=bots-money`,
  `${ws}/bots/card`,
  `${ws}/approvals`,
  `${ws}/deliverables`,
  `${ws}/tasks`,
  `${ws}/plan`,
  `${ws}/service/sites`,
  `${ws}/service/presence`,
];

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
  const retry = await request.post("/api/workspaces/00000000-0000-4000-8000-000000000000/tasks/00000000-0000-4000-8000-000000000001/retry", { data: { lang: "en" } });
  expect(retry.status()).toBe(503);
  expect(await retry.json()).toEqual({ error: "not_configured" });
  const step = await request.post("/api/workspaces/00000000-0000-4000-8000-000000000000/steps/00000000-0000-4000-8000-000000000002", { data: { approve: true } });
  expect(step.status()).toBe(503);
  // Business bots: saving a setup, reading it back, the brands to save it to.
  const bots = await request.post("/api/workspaces/00000000-0000-4000-8000-000000000000/bots", { data: { setups: [{ bot: "invoices", answers: {} }], lang: "en" } });
  expect(bots.status()).toBe(503);
  expect(await bots.json()).toEqual({ error: "not_configured" });
  expect((await request.get("/api/workspaces/00000000-0000-4000-8000-000000000000/bots")).status()).toBe(503);
  expect((await request.get("/api/account/workspaces")).status()).toBe(503);
  // The invoices desk: upload, list, remove, the Excel; the engine's result call (no engine set).
  const invoices = "/api/workspaces/00000000-0000-4000-8000-000000000000/bots/invoices";
  expect((await request.post(`${invoices}/documents`, { multipart: { file: { name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") } } })).status()).toBe(503);
  expect((await request.get(`${invoices}/documents`)).status()).toBe(503);
  expect((await request.delete(`${invoices}/documents/00000000-0000-4000-8000-000000000003`)).status()).toBe(503);
  expect((await request.get(`${invoices}/export`)).status()).toBe(503);
  // The other bots' file desks share the same calls.
  const sheets = "/api/workspaces/00000000-0000-4000-8000-000000000000/bots/collections";
  expect((await request.post(`${sheets}/documents`, { multipart: { file: { name: "cari.csv", mimeType: "text/csv", buffer: Buffer.from("a;b") } } })).status()).toBe(503);
  expect((await request.get(`${sheets}/documents`)).status()).toBe(503);
  // Billing: the trial, the checkout and cancelling wait for accounts; iyzico's calls back too.
  const billing = "/api/workspaces/00000000-0000-4000-8000-000000000000/billing";
  for (const path of ["trial", "checkout", "cancel", "card"]) {
    expect((await request.post(`${billing}/${path}`, { data: { offer: "bots-money", lang: "tr" } })).status()).toBe(503);
  }
  expect((await request.get(`${billing}/history`)).status()).toBe(503);
  // Putting a bot to work or pausing it waits for accounts too; the sweep isn't there without its secret.
  expect((await request.post("/api/workspaces/00000000-0000-4000-8000-000000000000/bots/invoices/state", { data: { run: true } })).status()).toBe(503);
  expect((await request.get("/api/bots/engine/sweep")).status()).toBe(404);
  // The assistant's inbox waits for accounts too.
  expect((await request.get("/api/workspaces/00000000-0000-4000-8000-000000000000/bots/assistant/inbox")).status()).toBe(503);
  expect((await request.post("/api/workspaces/00000000-0000-4000-8000-000000000000/bots/assistant/inbox/1", { data: { status: "done" } })).status()).toBe(503);
  expect((await request.get("/api/bots/engine/sweep", { headers: { authorization: "Bearer guess" } })).status()).toBe(404);
  const card = await request.post("/api/billing/iyzico/card?w=00000000-0000-4000-8000-000000000000", { form: { token: "x" }, maxRedirects: 0 });
  expect(card.status()).toBe(303);
  expect(new URL(card.headers()["location"]).pathname).toBe("/dashboard");
  expect((await request.post("/api/billing/iyzico/webhook", { data: { subscriptionReferenceCode: "x" } })).status()).toBe(503);
  const callback = await request.post("/api/billing/iyzico/callback", { form: { token: "x" }, maxRedirects: 0 });
  expect(callback.status()).toBe(303);
  expect(new URL(callback.headers()["location"]).pathname).toBe("/dashboard");
  const result = await request.post("/api/bots/engine/results", { data: { document_id: "00000000-0000-4000-8000-000000000003", status: "read", result: {} } });
  expect(result.status()).toBe(503);
  expect(await result.json()).toEqual({ error: "not_configured" });
  expect((await request.post("/api/account/workspaces", { data: { brandName: "X", needsName: false, sector: null } })).status()).toBe(503);
  // The person's data: export and deletion.
  expect((await request.get("/api/account/export")).status()).toBe(503);
  const del = await request.post("/api/account/delete", { data: { email: "a@example.com" } });
  expect(del.status()).toBe(503);
  expect(await del.json()).toEqual({ error: "not_configured" });
  expect((await request.post("/api/workspaces/00000000-0000-4000-8000-000000000000/bots/knowledge/ask", { data: { question: "izin?", lang: "tr" } })).status()).toBe(503);
});

test("the account page is honest while accounts aren't connected", async ({ page }) => {
  const res = await page.goto("/account");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[data-delete-account], [data-export-data]")).toHaveCount(0);
});

test("no sign-in links while accounts aren't connected", async ({ page }) => {
  const errors = collectErrors(page);
  // A service page's header (and its phone menu).
  await page.goto("/sites");
  await expect(page.locator("header").first()).toBeVisible();
  // Give the header time to ask for the session (it must not, without Supabase settings).
  await page.waitForTimeout(800);
  await expect(page.locator('header a[href^="/auth/"], header a[href="/dashboard"]')).toHaveCount(0);
  const toggle = page.locator('button[aria-controls="page-menu"]');
  if (await toggle.isVisible()) {
    await toggle.click();
    await expect(page.locator("#page-menu")).toBeVisible();
    await expect(page.locator("#page-menu [data-account-links]")).toHaveCount(0);
    await expect(page.locator('#page-menu a[href^="/auth/"]')).toHaveCount(0);
  }
  // The home page's menu.
  await openHome(page, "en");
  await expect(page.locator("#start #brand-name")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.locator("#site-menu")).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.locator("#site-menu [data-account-links]")).toHaveCount(0);
  await expect(page.locator('#site-menu a[href^="/auth/"], #site-menu a[href="/dashboard"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the start flow's end is honest about saving to an account", async ({ page }) => {
  const errors = collectErrors(page);
  await page.route("**/api/brand-story", (route) => route.fulfill({ json: { story: { tagline: "t", story: "s", vision: "v", positioning: "p" } } }));
  await openHome(page, "en");
  await expect(page.locator("#start #brand-name")).toBeVisible({ timeout: 20_000 });
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='need:other']").click();
  await page.locator("#need-other").fill("More customers from Instagram");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='audience:young']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='feel:calm']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#dream-field").fill("A calm coastal brand for travellers.");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.waitForFunction(() => "__reveal" in window);
  await page.evaluate(() => (window as unknown as { __reveal: { finish: () => void } }).__reveal.finish());
  await expect(page.locator("[data-reveal='ready']")).toBeVisible();
  // While accounts aren't connected, nothing offers to save to one.
  await expect(page.locator("[data-save-account]")).toHaveCount(0);
  await expect(page.locator('#start a[href^="/auth/"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
