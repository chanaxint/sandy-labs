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
  // The yes/no questions before the form are answered unless a test is about them.
  if (!opts.hooks)
    await page.addInitScript(() => {
      if (!localStorage.getItem("sandy-start-hooks")) localStorage.setItem("sandy-start-hooks", JSON.stringify({ costs: true, sales: true, night: false }));
    });
  await page.goto(`/?debug${hash}`);
}
