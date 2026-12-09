import { expect, test } from "@playwright/test";
import { collectErrors, goToFrame, openHome, startJourney, visibleLines } from "./helpers";

/** The approved story: the line on screen at a frame in the middle of each one (README "The story"). */
const moments: [number, string | null][] = [
  [380, "clouds"],
  [525, "island-1"],
  [960, "takeoff"],
  [1640, "swap"],
  [2300, "mountains"],
  [2580, "snowboard-a"],
  [3925, "miami"],
  [4090, "jet"],
  [4270, "jet-leaves"],
  [4400, null], // the camera tilts up to the sky: no line
  [4730, "night"],
  [4990, "final"],
];

test("the journey tells the story at its moments, without errors", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en");
  await startJourney(page);
  for (const [frame, id] of moments) {
    await goToFrame(page, frame);
    const lines = await visibleLines(page);
    expect(lines, `frame ${frame}`).toEqual(id ? [id] : []);
  }
  await expect(page.locator(".story-cta").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("Turkish copy is shown in Turkish", async ({ page }) => {
  await openHome(page, "tr");
  await startJourney(page);
  await goToFrame(page, 2580);
  await expect(page.locator('[data-story="snowboard-a"]')).toContainText("İşte o zaman");
});

test("cloud A covers the cuts and opens on the open sea", async ({ page }) => {
  await openHome(page, "en");
  await startJourney(page);
  const veilShown = () => page.evaluate(() => getComputedStyle(document.querySelector('[data-veil="a"]')!).visibility);
  await goToFrame(page, 1000);
  expect(await veilShown()).toBe("visible");
  await goToFrame(page, 1100);
  expect(await veilShown()).toBe("hidden");
  // Scrolling back brings the cloud and its line back.
  await goToFrame(page, 960);
  expect(await visibleLines(page)).toEqual(["takeoff"]);
});

test("the jump beat holds on the freeze and hands the scroll back", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "wheel input; the beat itself is the same on phones");
  await openHome(page, "en");
  await startJourney(page);
  await goToFrame(page, 3010);
  await page.mouse.move(720, 450);
  const state = () => page.evaluate(() => (window as unknown as { __jump: { state: string } }).__jump.state);
  let seen = "";
  for (let i = 0; i < 60 && seen !== "holding"; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(80);
    seen = await state();
  }
  expect(seen).toBe("holding");
  await expect(page.locator('[data-story="snowboard-b"]')).toBeVisible();
  await expect.poll(state, { timeout: 8_000 }).toBe("done");
});

test("the start questions come inside the journey: the film holds until answered or skipped", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en");
  await startJourney(page);
  const jump = (f: number) => page.evaluate((x) => (window as unknown as { __pace: { goTo: (f: number) => void } }).__pace.goTo(x), f);
  const held = () => page.evaluate(() => document.documentElement.classList.contains("scroll-held"));
  await jump(500);
  await page.waitForTimeout(400);
  await jump(640);
  const card = page.locator("[data-journey-question='brand']");
  await expect(card).toBeVisible();
  expect(await held()).toBe(true);
  // Answered: saved with the start flow's draft, and the story goes on.
  await page.locator("#brand-name").fill("Olive & Clay");
  await card.locator("fieldset .create-option").first().click();
  await card.getByRole("button", { name: "Continue" }).click();
  await expect(card).toBeHidden();
  expect(await held()).toBe(false);
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-start-draft") ?? "{}"));
  expect(draft.brand.name).toBe("Olive & Clay");
  // The next stop is skipped: the story goes on.
  await jump(3250);
  await page.waitForTimeout(400);
  await jump(3330);
  const need = page.locator("[data-journey-question='need']");
  await expect(need).toBeVisible();
  await need.getByRole("button", { name: "Skip for now" }).click();
  await expect(need).toBeHidden();
  expect(await held()).toBe(false);
  expect(errors).toEqual([]);
});

test("answers from an earlier visit come back filled in at the stop", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "sandy-start-draft",
      JSON.stringify({ v: 1, brand: { name: "Olive & Clay", needsName: false }, sector: "food", sectorOther: "", choice: null, site: null, style: null, brief: "", finished: false, savedAt: "" }),
    ),
  );
  await openHome(page, "en");
  await startJourney(page);
  await page.evaluate(() => (window as unknown as { __pace: { goTo: (f: number) => void } }).__pace.goTo(500));
  await page.waitForTimeout(400);
  await page.evaluate(() => (window as unknown as { __pace: { goTo: (f: number) => void } }).__pace.goTo(640));
  await expect(page.locator("[data-journey-question='brand']")).toBeVisible();
  await expect(page.locator("#brand-name")).toHaveValue("Olive & Clay");
});
