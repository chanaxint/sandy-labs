import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

const fixtures = path.join(__dirname, "../unit/fixtures/orders");

/**
 * The order suggestion bot's desk (beta; doc "The order suggestion bot") in its Studio preview:
 * the four files read in the browser, columns matched, personal columns never sent, the engine's
 * result with every step under "Why this much?", and the Excel download.
 */
test("the order desk reads the files here and sends only sums", async ({ page }) => {
  const errors = collectErrors(page);
  let sent = "";
  await page.route("**/api/workspaces/preview/bots/orders/documents", async (route) => {
    if (route.request().method() === "POST") {
      sent = route.request().postDataBuffer()?.toString("utf8") ?? "";
      await route.fulfill({ status: 200, json: { document: { duplicate: false } } });
    } else await route.fulfill({ status: 200, json: { documents: [] } });
  });
  await page.goto("/studio/orders");
  await expect(page.locator("[data-beta]").first()).toBeVisible();
  const send = page.locator("[data-order-send]");
  await expect(send).toBeDisabled();
  for (const kind of ["sales", "stock", "incoming", "products"]) {
    await page.setInputFiles(`[data-order-file=${kind}]`, path.join(fixtures, `${kind}.csv`));
    await expect(page.locator(`[data-order-slot=${kind}][data-ready]`)).toBeVisible();
  }
  await expect(page.locator("[data-order-slot=sales] [data-order-personal]")).toContainText("Telefon");
  // A required column taken away holds the calculation back.
  await page.locator("[data-order-slot=sales] [data-order-field=qty]").selectOption("");
  await expect(page.locator("[data-order-slot=sales] [data-order-missing]")).toBeVisible();
  await expect(send).toBeDisabled();
  await page.locator("[data-order-slot=sales] [data-order-field=qty]").selectOption({ index: 4 });
  await expect(send).toBeEnabled();
  await send.click();
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  expect(sent).toContain('"kind":"sandy-orders-v1"');
  expect(sent).toContain("UN-50");
  const phones = readFileSync(path.join(fixtures, "sales.csv"), "utf8").match(/05\d{2} ?\d{3} ?\d{2} ?\d{2}/g) ?? [];
  expect(phones.length).toBeGreaterThan(0);
  for (const p of phones.slice(0, 5)) expect(sent).not.toContain(p);
  expect(sent).not.toContain("Yıldız Market");
  expect(errors).toEqual([]);
});

test("the result: totals, filters, the arithmetic, the Excel file", async ({ page }) => {
  await page.goto("/studio/orders");
  const result = page.locator("[data-order-result]");
  await expect(result).toBeVisible();
  await expect(result.locator("[data-order-backtest]")).toBeVisible();
  await expect(result.locator("[data-order-row]")).toHaveCount(3);
  await result.locator("[data-order-filter=dead]").click();
  await expect(result.locator("[data-order-row=ESKI-01]")).toBeVisible();
  await result.locator("[data-order-filter=order]").click();
  await result.locator("[data-order-row=UN-50] button").click();
  await expect(result.locator("[data-order-why]")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), result.locator("[data-order-download]").click()]);
  expect(download.suggestedFilename()).toMatch(/^siparis-onerisi-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const bytes = readFileSync((await download.path())!);
  expect(bytes.subarray(0, 2).toString("latin1")).toBe("PK");
});
