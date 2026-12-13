import type { Page } from "@playwright/test";

type Lang = "en" | "tr";

/** Errors in the page or its console (CSP violations show up here too). */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

/** Opens the home page in a language, with the journey's test hooks (`?debug`). */
export async function openHome(page: Page, lang: Lang = "en", hash = "", opts: { hooks?: boolean; opening?: boolean } = {}) {
  await page.addInitScript((l) => localStorage.setItem("sandy-lang", l), lang);
  await page.goto(`/?debug${hash}`);
  // Every visit opens with the logo over the clouds (HomeOpening), skipped for a hash: passed
  // here unless a test is about it.
  if (opts.opening || hash) return;
  await passOpening(page);
  // Then "What matters for your brand?" before the form: answered here unless a test is about them.
  if (!opts.hooks) await answerHooks(page);
}

/** Presses the opening's start button and waits until the clouds have opened onto the start screen. */
export async function passOpening(page: Page) {
  await page.locator(".intro-start").click({ timeout: 30_000 });
  await page.locator("[data-home-opening]").waitFor({ state: "detached", timeout: 30_000 });
}

/** Goes past "What matters for your brand?" (lib/site/hooks.ts), picking the first two wishes. */
export async function answerHooks(page: Page) {
  const wishes = page.locator("[data-wishes]");
  await wishes.waitFor({ timeout: 30_000 });
  await page.locator("[data-wish='costs']").click();
  await page.locator("[data-wish='sales']").click();
  await page.locator("[data-wishes-continue]").click();
  await page.locator("#start #brand-name").waitFor({ timeout: 30_000 });
}
