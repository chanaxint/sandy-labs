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
export async function openHome(page: Page, lang: Lang = "en", hash = "") {
  await page.addInitScript((l) => localStorage.setItem("sandy-lang", l), lang);
  await page.goto(`/?debug${hash}`);
}

/** Presses start and waits until the film has run to the first line and the scroll is the visitor's. */
export async function startJourney(page: Page) {
  await page.locator(".intro-start").click();
  await page.waitForFunction(() => {
    const j = (window as unknown as { __journey?: { shown: number } }).__journey;
    return !!j && j.shown > 300 && !document.documentElement.classList.contains("scroll-held");
  }, null, { timeout: 30_000 });
}

/**
 * Jumps the scroll to a film frame (the site's own immediate jump) and lets the lines
 * settle; checked and repeated if the smooth scroll was still easing.
 */
export async function goToFrame(page: Page, frame: number) {
  for (let attempt = 0; attempt < 4; attempt++) {
    // Through the site's own jump (the smooth scroll's scrollTo), so a later wheel
    // continues from there instead of from where the smooth scroll last was.
    await page.evaluate((f) => {
      const pace = (window as unknown as { __pace: { goTo: (f: number) => void } }).__pace;
      pace.goTo(f);
    }, frame);
    await page.waitForTimeout(400);
    const at = await page.evaluate(() => (window as unknown as { __journey: { target: number } }).__journey.target);
    if (Math.abs(at - frame) < 3) break;
  }
  await page.waitForTimeout(1200);
}

/** The story lines on screen now (visible and not faded out). */
export function visibleLines(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-story]")]
      .filter((e) => getComputedStyle(e).visibility !== "hidden" && Number(getComputedStyle(e).opacity) > 0.05)
      .map((e) => e.dataset.story),
  );
}
