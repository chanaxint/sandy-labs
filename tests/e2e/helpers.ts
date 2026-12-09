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
export async function openHome(page: Page, lang: Lang = "en", hash = "", opts: { hooks?: boolean } = {}) {
  await page.addInitScript((l) => localStorage.setItem("sandy-lang", l), lang);
  await page.goto(`/?debug${hash}`);
  // Every visit opens on the yes/no questions before the form: answered here unless a test is about them
  // (or opens a section by its hash).
  if (!opts.hooks && !hash) await answerHooks(page);
}

/** Answers the start screen's yes/no questions (lib/site/hooks.ts) with "yes", "yes", "not now". */
export async function answerHooks(page: Page) {
  for (const [hook, yes] of [["costs", true], ["sales", true], ["night", false]] as const) {
    const box = page.locator(`[data-hook='${hook}']`);
    await box.waitFor({ timeout: 30_000 });
    await box.locator("button").nth(yes ? 0 : 1).click();
  }
  await page.locator("#start #brand-name").waitFor({ timeout: 30_000 });
}
