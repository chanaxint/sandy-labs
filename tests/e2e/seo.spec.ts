import { expect, test, type Page } from "@playwright/test";
import { collectErrors } from "./helpers";

/**
 * Search and sharing metadata, the legal pages and the contact form's honest state
 * (the test server runs without Supabase or e-mail settings).
 */

const services = ["/sites", "/reach", "/presence", "/flow"];
const legal = ["/legal/privacy", "/legal/terms", "/legal/cookies", "/legal/distance-sales"];

test("robots.txt opens the public site and closes the private paths", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toMatch(/User-Agent: \*/i);
  expect(body).toContain("Allow: /");
  for (const path of ["/studio", "/dashboard", "/workspace", "/auth", "/api"]) expect(body).toContain(`Disallow: ${path}`);
  expect(body).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
});

test("the sitemap lists home, the bots, contact and the four services, and no unpublished or private page", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const locs = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(locs.sort()).toEqual(["/", "/bots", "/contact", ...services].sort());
  for (const path of [...legal, "/studio", "/dashboard"]) expect(locs).not.toContain(path);
});

async function meta(page: Page) {
  return page.evaluate(() => {
    const content = (sel: string) => document.querySelector(sel)?.getAttribute("content") ?? null;
    return {
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
      hreflang: document.querySelectorAll('link[rel="alternate"][hreflang]').length,
      ogTitle: content('meta[property="og:title"]'),
      ogDescription: content('meta[property="og:description"]'),
      ogUrl: content('meta[property="og:url"]'),
      ogImage: content('meta[property="og:image"]'),
      twitterCard: content('meta[name="twitter:card"]'),
      robots: content('meta[name="robots"]'),
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? ""),
    };
  });
}

/** No invented company facts in structured data: no address, phone, founding date, ratings or prices. */
const fabricated = ["address", "telephone", "foundingDate", "aggregateRating", "review", "offers", "price", "priceRange", "email", "sameAs", "areaServed"];

function checkLd(raw: string[]) {
  expect(raw.length).toBe(1);
  const data = JSON.parse(raw[0]) as { "@context": string; "@graph": Record<string, unknown>[] };
  expect(data["@context"]).toBe("https://schema.org");
  for (const node of data["@graph"]) for (const key of fabricated) expect(node, `${node["@type"]} has ${key}`).not.toHaveProperty(key);
  const org = data["@graph"].find((n) => n["@type"] === "Organization")!;
  expect(org.name).toBe("Sandy Labs");
  return data["@graph"];
}

test("home: canonical, Open Graph, Twitter card and structured data", async ({ page, request }) => {
  await page.goto("/");
  const m = await meta(page);
  expect(new URL(m.canonical!).pathname).toBe("/");
  expect(m.ogTitle).toContain("Sandy Labs");
  expect(m.ogDescription).toBeTruthy();
  expect(new URL(m.ogUrl!).pathname).toBe("/");
  expect(m.twitterCard).toBe("summary_large_image");
  // One URL for both languages (switched in the browser): no hreflang alternates.
  expect(m.hreflang).toBe(0);
  // The share image and the logo exist.
  expect((await request.get(new URL(m.ogImage!).pathname)).status()).toBe(200);
  const graph = checkLd(m.ld);
  expect(graph.filter((n) => n["@type"] === "Service").map((n) => n.name)).toEqual(["SandySites", "SandyReach", "SandyPresence", "SandyFlow"]);
  const logo = graph.find((n) => n["@type"] === "Organization")!.logo as string;
  expect((await request.get(new URL(logo).pathname)).status()).toBe(200);
});

test("a service page: its own canonical, cards and Service data", async ({ page }) => {
  await page.goto("/reach");
  const m = await meta(page);
  expect(new URL(m.canonical!).pathname).toBe("/reach");
  expect(m.ogTitle).toContain("SandyReach");
  expect(new URL(m.ogUrl!).pathname).toBe("/reach");
  expect(m.twitterCard).toBe("summary_large_image");
  const graph = checkLd(m.ld);
  const service = graph.find((n) => n["@type"] === "Service")!;
  expect(service.name).toBe("SandyReach");
  expect(new URL(service.url as string).pathname).toBe("/reach");
});

test("the legal pages say they are being prepared, in both languages, and aren't indexed", async ({ page }) => {
  const errors = collectErrors(page);
  for (const path of legal) {
    await page.goto(path);
    await expect(page.locator("[data-legal-state='being-prepared']")).toContainText("This document is being prepared and will be published before launch.");
    expect((await meta(page)).robots).toContain("noindex");
  }
  await page.evaluate(() => localStorage.setItem("sandy-lang", "tr"));
  await page.reload();
  await expect(page.locator("[data-legal-state='being-prepared']")).toContainText("Bu belge hazırlanıyor ve lansmandan önce yayımlanacak.");
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  // The language choice carries over to the next page.
  await page.goto("/sites");
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.getByText("Neler alırsın")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the footer links to the legal pages", async ({ page }) => {
  await page.goto("/flow");
  for (const path of legal) await expect(page.locator(`footer a[href="${path}"]`)).toHaveCount(1);
});

test("the contact form says plainly that messages can't be received yet", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => localStorage.setItem("sandy-lang", "en"));
  await page.goto("/contact");
  const box = page.locator("[data-contact-state]");
  await expect(box).toHaveAttribute("data-contact-state", "not-connected");
  await expect(box).toContainText("Messages can't be received here yet.");
  // No form that could pretend to send.
  await expect(page.locator("#contact form")).toHaveCount(0);
  await expect(page.locator("#contact").getByRole("button", { name: /send/i })).toHaveCount(0);
  expect(errors).toEqual([]);
});
