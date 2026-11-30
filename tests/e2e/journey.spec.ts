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
