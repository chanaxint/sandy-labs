import { expect, test } from "@playwright/test";
import { collectErrors, openHome } from "./helpers";

test("security headers are sent", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("default-src 'self'");
  expect(h["content-security-policy"]).toContain("frame-ancestors 'self'");
  expect(h["x-frame-options"]).toBe("SAMEORIGIN");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("the Studio is closed in production without its password", async ({ request, playwright, baseURL }) => {
  expect((await request.get("/studio")).status()).toBe(401);
  const authed = await playwright.request.newContext({ baseURL, httpCredentials: { username: "studio", password: "e2e-studio-password" } });
  expect((await authed.get("/studio")).status()).toBe(200);
  await authed.dispose();
});

test("the home page's sections after the journey", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en", "#plans");
  for (const id of ["introduction", "ecosystem", "plans", "platform", "about", "contact"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await expect(page.locator("#plans")).toContainText("Pricing announced at launch");
  expect(errors).toEqual([]);
});

test("the four service pages open, and nothing else", async ({ page }) => {
  for (const [route, name] of [["/sites", "SandySites"], ["/reach", "SandyReach"], ["/presence", "SandyPresence"], ["/flow", "SandyFlow"]]) {
    await page.goto(route);
    await expect(page.locator("h1")).toHaveText(name);
  }
  expect((await page.goto("/nope"))?.status()).toBe(404);
});

test("SandyFlow lists the business bots; the other service pages do not", async ({ page }) => {
  await page.goto("/flow");
  const bots = page.locator("section[aria-labelledby='bots-title']");
  await expect(bots.locator("h2")).toHaveText("Ready-made bots for the routine office work.");
  await expect(bots.locator("li")).toHaveCount(8);
  await page.goto("/sites");
  await expect(page.locator("#bots-title")).toHaveCount(0);
});

test("the home starts on the looping video with the first question in front", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "tr");
  await expect(page.locator("#start h1")).toHaveText("Markanızı birlikte kuralım.");
  const video = await page.locator("#start video").evaluate((v: HTMLVideoElement) => ({ loop: v.loop, muted: v.muted, autoplay: v.autoplay }));
  expect(video).toEqual({ loop: true, muted: true, autoplay: true });
  // The journey film is off the page.
  await expect(page.locator(".intro-start, [data-story]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the start flow: brand, a bundle without a website, brief, summary saved on this device", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en");
  await expect(page.locator("#start #brand-name")).toBeVisible({ timeout: 20_000 });
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('input[name="sector"]').first().check({ force: true });
  await page.getByRole("button", { name: "Continue" }).click();
  // A single service without a website: the website steps are skipped.
  await page.getByRole("button", { name: "Just one service" }).click();
  await page.locator('input[name="plan-single"][value="presence"]').check({ force: true });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#dream-field").fill("A calm coastal brand for travellers.");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Tidewater")).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-start-draft") ?? "null"));
  expect(draft?.brand?.name).toBe("Tidewater");
  expect(draft?.finished).toBe(true);
  expect(errors).toEqual([]);
});
