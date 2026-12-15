import { expect, test } from "@playwright/test";
import { collectErrors, openHome, passOpening } from "./helpers";

test("security headers are sent", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("default-src 'self'");
  expect(h["content-security-policy"]).toContain("frame-ancestors 'self'");
  expect(h["x-frame-options"]).toBe("SAMEORIGIN");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-powered-by"]).toBeUndefined();
  expect(h["content-security-policy"]).not.toContain("iyzipay");
});

test("iyzico's forms are let in on the subscribe and card pages only", async ({ request }) => {
  for (const page of ["subscribe", "card"]) {
    const csp = (await request.get(`/workspace/00000000-0000-4000-8000-000000000000/bots/${page}`)).headers()["content-security-policy"];
    expect(csp).toContain("script-src 'self' 'unsafe-inline' https://*.iyzipay.com");
    expect(csp).toContain("form-action 'self' https://*.iyzipay.com");
    expect(csp).toContain("frame-ancestors 'self'");
  }
  const bots = (await request.get("/workspace/00000000-0000-4000-8000-000000000000/bots")).headers()["content-security-policy"];
  expect(bots).not.toContain("iyzipay");
});

test("the Studio is closed in production without its password", async ({ request, playwright, baseURL }) => {
  expect((await request.get("/studio")).status()).toBe(401);
  const authed = await playwright.request.newContext({ baseURL, httpCredentials: { username: "studio", password: "e2e-studio-password" } });
  expect((await authed.get("/studio")).status()).toBe(200);
  await authed.dispose();
});

test("the home is the start screen alone; contact and the bots have their own pages", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en");
  await expect(page.locator("main > section")).toHaveCount(1);
  for (const id of ["introduction", "ecosystem", "plans", "platform", "about", "contact"]) await expect(page.locator(`#${id}`)).toHaveCount(0);
  await page.goto("/contact");
  await expect(page.locator("#contact-title")).toBeVisible();
  await page.goto("/bots");
  await expect(page.locator("[data-bots-page]")).toHaveText("The routine work, handed to bots.");
  await expect(page.locator("[data-bot-scene]")).toHaveCount(13);
  expect(errors).toEqual([]);
});

test("the four service pages open, and nothing else", async ({ page }) => {
  for (const [route, name] of [["/sites", "SandySites"], ["/reach", "SandyReach"], ["/presence", "SandyPresence"], ["/flow", "SandyFlow"]]) {
    await page.goto(route);
    await expect(page.locator("h1")).toHaveText(name);
  }
  expect((await page.goto("/nope"))?.status()).toBe(404);
});

test("the bots page's packages: the set that fits their picks stands out; starting opens the set's setup", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    const draft = { v: 1, savedAt: "", brand: { name: "Tidewater", needsName: false }, sector: null, sectorOther: "", choice: null, site: null, style: null, brief: "", finished: true, tasks: ["invoices", "collections", "other"], tasksOther: "Matching bank payments to orders" };
    localStorage.setItem("sandy-start-draft", JSON.stringify(draft));
    localStorage.setItem("sandy-lang", "en");
  });
  await page.goto("/bots");
  const packs = page.locator("[data-bot-packages]");
  await expect(packs.locator("[data-bot-package]")).toHaveCount(6);
  // Invoices and collections both sit in "Money matters": that set fits.
  await expect(packs.locator("[data-fits]")).toHaveAttribute("data-bot-package", "money");
  await expect(packs.locator("[data-bot-package='money']")).toContainText("Pricing announced at launch");
  // Their own work: a bot built for it, priced separately.
  await expect(packs.locator("[data-own-work]")).toContainText("Matching bank payments to orders");
  // Their own set: the picked bots are already in; one more is added, one taken out.
  const own = packs.locator("[data-bot-package='own']");
  await expect(own.locator("[aria-checked=true]")).toHaveCount(2);
  await own.locator("[data-build-bot='invoices']").click();
  await own.locator("[data-build-bot='assistant']").click();
  await expect(own.locator("[data-build-count]")).toHaveText("2");
  await expect(own.locator("a[data-start-package='own']")).toHaveAttribute("href", "/bots/setup?bots=collections%2Cassistant");
  await own.locator("[data-build-bot='collections']").click();
  await own.locator("[data-build-bot='assistant']").click();
  await expect(own.locator("a[data-start-package='own']")).toHaveCount(0);
  await packs.locator("[data-start-package='money']").click();
  await expect(page).toHaveURL(/\/bots\/setup\?bots=invoices%2Ccollections%2Cquotes%2Creports/);
  await expect(page.locator("h1")).toHaveText("Let's set up Tidewater's bots.");
  expect(errors).toEqual([]);
});

test("a set's setup: what the start screen told us isn't asked again, the business once, each bot's questions under its name, saved per bot, sent to us", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.clear();
    localStorage.setItem("sandy-lang", "en");
    localStorage.setItem("sandy-start-draft", JSON.stringify({ v: 1, savedAt: "", brand: { name: "Tidewater", needsName: false }, finished: true }));
  });
  await page.goto("/bots/setup?bots=invoices,collections");
  // The start screen's answers: greeted by name, the name not asked again.
  await expect(page.locator("h1")).toHaveText("Let's set up Tidewater's bots.");
  await expect(page.locator("[data-setup-known]")).toContainText("Name: Tidewater");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("[data-setup-group]")).toHaveText("Tidewater");
  await expect(page.locator("h1")).toHaveText("What kind of business is it?");
  const seen: string[] = [];
  for (let i = 0; i < 30; i++) {
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();
    const title = (await h1.textContent()) ?? "";
    if (await page.locator("[data-setup-handoff]").count()) break;
    seen.push(`${(await page.locator("[data-setup-group]").textContent()) ?? ""}: ${title}`);
    const text = page.locator("input[data-autofocus]:not([type=number])");
    if (title.includes("number should customers call")) {
      // A phone number takes no letters.
      await text.fill("call me 0216 555 12 34");
      await expect(text).toHaveValue("0216 555 12 34");
    }
    if (title.includes("IBAN")) {
      // A wrong IBAN stays on its question, saying what is wrong.
      await text.fill("TR12 3456");
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.locator("[data-setup-error]")).toContainText("This IBAN isn't right");
      await expect(h1).toHaveText(title);
      await text.fill("TR33 0006 1005 1978 6457 8413 26");
      await expect(page.locator("[data-setup-error]")).toHaveCount(0);
    }
    const fill = title.includes("tax") ? "1234567890" : title.includes("website") ? "tidewater.com" : "Tidewater Ltd";
    if ((await text.count()) && !(await text.inputValue())) await text.fill(fill);
    const radios = page.locator("[role=radiogroup] label");
    if ((await radios.count()) && !(await page.locator("[role=radiogroup] input:checked").count())) {
      await radios.first().click();
      await expect(h1).not.toHaveText(title);
      continue;
    }
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("h1, [data-setup-handoff]").first()).not.toHaveText(title);
  }
  // Each question once: the business first, then the invoice reader's, then the collections tracker's.
  expect(seen.filter((q) => q.startsWith("Tidewater:")).length).toBe(4);
  expect(seen.some((q) => q.startsWith("Invoice reader: Which accounting software"))).toBe(true);
  expect(seen.some((q) => q.startsWith("Collections tracker: Which IBAN"))).toBe(true);
  expect(new Set(seen).size).toBe(seen.length);
  // No review screen: the last answer saves the setup (owner's brief).
  await expect(page.locator("dl")).toHaveCount(0);
  await expect(page.locator("[data-setup-handoff]")).toContainText("Accounts and the bot engine aren't connected yet");
  // Each bot's answers under its own key, the business's included.
  const saved = await page.evaluate(() => ({
    inv: JSON.parse(localStorage.getItem("sandy-bot-setup:invoices") ?? "null"),
    col: JSON.parse(localStorage.getItem("sandy-bot-setup:collections") ?? "null"),
  }));
  expect(saved.inv).toMatchObject({ done: true, answers: { name: "Tidewater", software: "parasut", vat: ["20", "10"] } });
  expect(saved.col).toMatchObject({ done: true, answers: { name: "Tidewater", phone: "0216 555 12 34", iban: "TR33 0006 1005 1978 6457 8413 26", term: 30, toneFirst: "gentle" } });
  await page.locator("[data-setup-send]").click();
  await expect(page).toHaveURL(/\/contact\?topic=flow&about=/);
  await expect(page.locator("[data-contact-request]")).toContainText("I've set up my bots: Invoice reader, Collections tracker. Business: Tidewater");
  expect(errors).toEqual([]);
});

test("SandyFlow lists the business bots; the other service pages do not", async ({ page }) => {
  await page.goto("/flow");
  const bots = page.locator("section[aria-labelledby='bots-title']");
  await expect(bots.locator("h2")).toHaveText("Ready-made bots for the routine office work.");
  await expect(bots.locator("li")).toHaveCount(13);
  await page.goto("/sites");
  await expect(page.locator("#bots-title")).toHaveCount(0);
});

test("the home starts on the looping video with the wishes screen in front", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "tr", "", { hooks: true });
  await expect(page.locator("#start h1")).toHaveText("Markanız için neler önemli?");
  const video = await page.locator("#start video").evaluate((v: HTMLVideoElement) => ({ loop: v.loop, muted: v.muted, autoplay: v.autoplay }));
  expect(video).toEqual({ loop: true, muted: true, autoplay: true });
  // The journey film is off the page.
  await expect(page.locator(".intro-start, [data-story]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the start flow: brand, their own need, brief, then the brand put together; saved on this device", async ({ page }) => {
  const errors = collectErrors(page);
  // The story the assistant writes from their answers (app/api/brand-story), stood in for here.
  let asked: Record<string, unknown> = {};
  await page.route("**/api/brand-story", async (route) => {
    asked = route.request().postDataJSON();
    await route.fulfill({
      json: { story: { tagline: "Calm by the sea.", story: "Born on the coast.", vision: "A quiet stay for every traveller.", positioning: "For calm travellers, Tidewater is the slow choice." } },
    });
  });
  await openHome(page, "en");
  await expect(page.locator("#start #brand-name")).toBeVisible({ timeout: 20_000 });
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  // "Something else", in their own words: no website, so the website steps are skipped.
  await page.locator("[data-pick='need:other']").click();
  await page.locator("#need-other").fill("More customers from Instagram");
  await page.getByRole("button", { name: "Continue" }).click();
  // Who it is for, how it should feel.
  await expect(page.locator("#start h1")).toHaveText("Who is Tidewater for?");
  await page.locator("[data-pick='audience:young']").click();
  await page.locator("[data-pick='audience:other']").click();
  await expect(page.locator("#audience-other")).toBeFocused();
  await page.locator("#audience-other").fill("Surfers");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#start h1")).toHaveText("How should Tidewater feel?");
  await page.locator("[data-pick='feel:calm']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#dream-field").fill("A calm coastal brand for travellers.");
  await page.getByRole("button", { name: "Continue" }).click();
  // The end: the brand is put together (a percentage, their answers), then shown.
  await expect(page.locator("#start h1")).toHaveText("Building your brand");
  await expect(page.locator("[data-reveal-line]")).toBeVisible();
  await page.waitForFunction(() => "__reveal" in window);
  await page.evaluate(() => (window as unknown as { __reveal: { finish: () => void } }).__reveal.finish());
  await expect(page.locator("[data-reveal='ready']")).toBeVisible();
  await expect(page.locator("#start h1")).toHaveText("Tidewater: Preview");
  // The brand book: the story (their own words while the assistant isn't connected) and their package.
  await expect(page.locator("[data-brand-book] [data-story-state='ok']")).toContainText("Born on the coast.");
  await expect(page.locator("[data-brand-book]")).toContainText("A quiet stay for every traveller.");
  expect(asked).toMatchObject({ name: "Tidewater", feel: "Calm", brief: "A calm coastal brand for travellers.", audience: ["Young people", "Surfers"] });
  await expect(page.locator("[data-brand-book]")).toContainText("Surfers");
  await expect(page.locator("[data-brand-package]")).toBeVisible();
  // Only "Edit answers" stays under it.
  await expect(page.getByRole("button", { name: "Edit answers" })).toBeVisible();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-start-draft") ?? "null"));
  expect(draft?.brand?.name).toBe("Tidewater");
  expect(draft?.finished).toBe(true);
  expect(errors).toEqual([]);
});

test("Only automation: the work that takes their time leads to the bots page; no name-finding is offered", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en");
  await expect(page.locator("#start")).not.toContainText("I need a name");
  await page.locator("#brand-name").fill("Solemate");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Only automation: no website steps, no brand questions.
  await page.locator("[data-pick='need:automation']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Which work takes their time (each a bot).
  await expect(page.locator("#start h1")).toHaveText("Which work takes most of your time?");
  await page.locator("[data-pick='tasks:invoices']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Automation alone leads to the bots page, which knows the brand's name.
  await expect(page).toHaveURL(/\/bots$/);
  await expect(page.locator("[data-bots-page]")).toHaveText("Solemate's routine work, handed to bots.");
  // The work they picked comes first on the bots page.
  await expect(page.locator("[data-bot-scene]").first()).toHaveAttribute("data-bot-scene", "invoices");
  await expect(page.locator("[data-my-pick]")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("'What matters for your brand?' comes first, then the form; the questions use the brand's name", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en", "", { hooks: true });
  await expect(page.locator("#start h1")).toHaveText("What matters for your brand?");
  // Three wishes and "Something else".
  await expect(page.locator("[data-wish]")).toHaveCount(4);
  // Pick two wishes, change their mind on one: no "no" to press, nothing forced.
  await page.locator("[data-wish='costs']").click();
  await page.locator("[data-wish='sales']").click();
  await page.locator("[data-wish='sales']").click();
  await page.locator("[data-wish='night']").press(" ");
  await expect(page.locator("[data-wish='costs']")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("[data-wish='sales']")).toHaveAttribute("aria-checked", "false");
  await page.locator("[data-wishes-continue]").click();
  await expect(page.locator("#start h1")).toHaveText("Let's build your brand.");
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  // The questions speak of the brand by its name.
  await expect(page.locator("#start h1")).toHaveText("What does Tidewater need?");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-start-hooks") ?? "{}"));
  expect(saved).toEqual({ costs: true, sales: false, night: true, otherOn: false, other: "" });
  expect(errors).toEqual([]);
});

test("every visit starts from the first question again, with earlier answers filled in", async ({ page }) => {
  await openHome(page, "en", "", { hooks: true });
  await page.locator("[data-wish='night']").click();
  await page.locator("[data-wishes-continue]").click();
  await page.locator("#brand-name").fill("Tidewater");
  await page.reload();
  await passOpening(page);
  await expect(page.locator("[data-wishes]")).toBeVisible();
  // The wish picked before is still picked.
  await expect(page.locator("[data-wish='night']")).toHaveAttribute("aria-checked", "true");
  await page.locator("[data-wishes-continue]").click();
  await expect(page.locator("#brand-name")).toHaveValue("Tidewater");
});

test("'A website' in plain words brings the website steps; the end shows their site's preview", async ({ page }) => {
  await openHome(page, "en");
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='need:website']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#start h1")).toHaveText("Who is Tidewater for?");
  await page.locator("[data-pick='audience:young']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='feel:calm']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#start h1")).toHaveText("What kind of website should Tidewater open with?");
  await page.locator('#start label:has(input[name="site"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator('#start label:has(input[name="style"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#dream-field").fill("Linen for slow summers.");
  await page.getByRole("button", { name: "Continue" }).click();
  // The website preview is laid on the template for their kind of site, with their words.
  await page.waitForFunction(() => "__reveal" in window);
  await page.evaluate(() => (window as unknown as { __reveal: { finish: () => void } }).__reveal.finish());
  const frame = page.locator("[data-reveal='ready']");
  await expect(frame).toContainText("Tidewater");
  await expect(frame).toContainText("Linen for slow summers.");
  // A click opens it over the whole screen; Escape closes it.
  await frame.click();
  await expect(page.locator("[data-reveal-full]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-reveal-full]")).toHaveCount(0);
});

test("'Other' everywhere: their own words for a wish, the feel, the website's kind and look reach the end", async ({ page }) => {
  await openHome(page, "en", "", { hooks: true });
  await page.locator("[data-wish='other']").click();
  await expect(page.locator("#wish-other")).toBeFocused();
  await page.locator("#wish-other").fill("A name people remember");
  await page.locator("[data-wishes-continue]").click();
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='need:website']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#start h1")).toHaveText("Who is Tidewater for?");
  await page.locator("[data-pick='audience:young']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='feel:other']").click();
  await page.locator("#feel-other").fill("Honest, a little nostalgic");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-own='site']").click();
  await page.locator("#site-other").fill("A menu with online orders");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-own='style']").click();
  await page.locator("#style-other").fill("Dark, with gold details");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#dream-field").fill("Linen for slow summers.");
  await page.getByRole("button", { name: "Continue" }).click();
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-start-draft") ?? "null"));
  expect(draft).toMatchObject({ feel: "other", feelOther: "Honest, a little nostalgic", siteOwn: true, siteOther: "A menu with online orders", styleOwn: true, styleOther: "Dark, with gold details" });
  const hooks = await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-start-hooks") ?? "null"));
  expect(hooks).toMatchObject({ otherOn: true, other: "A name people remember" });
  await page.waitForFunction(() => "__reveal" in window);
  await page.evaluate(() => (window as unknown as { __reveal: { finish: () => void } }).__reveal.finish());
  await expect(page.locator("[data-brand-book]")).toContainText("Honest, a little nostalgic");
  await expect(page.locator("[data-brand-book]")).toContainText("A name people remember");
  await expect(page.locator("[data-own-site]")).toContainText("A menu with online orders");
  await expect(page.locator("[data-own-site]")).toContainText("Dark, with gold details");
});

test("several needs at once: every one comes back in the package, nothing dropped", async ({ page }) => {
  await page.route("**/api/brand-story", (route) => route.fulfill({ status: 503, json: { error: "not_configured" } }));
  await openHome(page, "en");
  await page.locator("#brand-name").fill("Tidewater");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#start h1")).toHaveText("What does Tidewater need?");
  // Nothing picked: nothing to go on with.
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  for (const n of ["identity", "website", "social", "ads", "automation", "other"]) await page.locator(`[data-pick='need:${n}']`).click();
  await page.locator("#need-other").fill("A shop window display");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#start h1")).toHaveText("Who is Tidewater for?");
  await page.locator("[data-pick='audience:young']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("[data-pick='feel:calm']").click();
  await page.getByRole("button", { name: "Continue" }).click();
  // The website's kind and look, then the work that takes their time.
  await page.locator('#start label:has(input[name="site"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator('#start label:has(input[name="style"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#start h1")).toHaveText("Which work takes most of your time?");
  await page.locator("[data-pick='tasks:invoices']").click();
  // Work no ready-made bot does: a bot built for it, priced separately.
  await page.locator("[data-pick='tasks:other']").click();
  await page.locator("#tasks-other").fill("Matching bank payments to orders");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#dream-field").fill("Linen for slow summers.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForFunction(() => "__reveal" in window);
  await page.evaluate(() => (window as unknown as { __reveal: { finish: () => void } }).__reveal.finish());
  const pkg = page.locator("[data-brand-package]");
  for (const id of ["identity", "website", "social", "ads", "automation", "other", "bot:invoices", "bot:custom"])
    await expect(pkg.locator(`[data-package-item='${id}']:not([data-suggested])`)).toHaveCount(1);
  await expect(pkg).toContainText("A shop window display");
  await expect(pkg.locator("[data-package-item='bot:custom']")).toContainText("Matching bank payments to orders");
  await expect(pkg.locator("[data-package-item='bot:custom']")).toContainText("priced separately");
  // Their bots last: the bots page, the work they named first.
  await pkg.locator("[data-watch-bots]").click();
  await expect(page).toHaveURL(/\/bots$/);
  await expect(page.locator("[data-bot-scene]").first()).toHaveAttribute("data-bot-scene", "invoices");
  // The draft keeps the picks and a plan holding them all.
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-start-draft") ?? "null"));
  expect(draft.needs).toEqual(["identity", "website", "social", "ads", "automation", "other"]);
  expect(draft.choice).toEqual({ kind: "bundle", id: "agency" });
});

test("the home opens with the loading screen, then the logo over the clouds; start goes down onto the start screen", async ({ page }) => {
  const errors = collectErrors(page);
  await openHome(page, "en", "", { opening: true });
  await expect(page.getByRole("status", { name: "Loading" })).toBeAttached();
  await expect(page.locator(".intro-start")).toBeVisible({ timeout: 15_000 });
  // The start screen waits behind it, out of reach.
  await expect(page.locator("#start")).toHaveAttribute("inert", "");
  await passOpening(page);
  await expect(page.locator("#start")).not.toHaveAttribute("inert", "");
  await expect(page.locator("[data-wishes]")).toBeVisible();
  await expect(page.locator("[data-header-mark]")).toBeVisible();
  // A reload starts with it again; a link to a place on the page skips it.
  await page.reload();
  await expect(page.locator(".intro-start")).toBeVisible({ timeout: 15_000 });
  await page.goto("/contact");
  await page.goto("/?debug#start");
  await expect(page.locator("[data-home-opening]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a setup left unfinished before the start screen's answers were known: the known ones still aren't asked", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.clear();
    localStorage.setItem("sandy-lang", "en");
    localStorage.setItem("sandy-start-draft", JSON.stringify({ v: 1, savedAt: "", brand: { name: "Sandy", needsName: false }, sector: "food", sectorOther: "", finished: true }));
    // Saved by an older visit: stopped on the name, nothing filled in.
    localStorage.setItem("sandy-bot-setup:set:assistant", JSON.stringify({ v: 1, answers: { name: "" }, at: "name", done: false, savedAt: "" }));
  });
  await page.goto("/bots/setup?bots=assistant");
  await expect(page.locator("[data-setup-group]")).toHaveText("Sandy");
  await expect(page.locator("h1")).toHaveText("Where can customers find you?");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sandy-bot-setup:set:assistant")!).answers)).toMatchObject({ name: "Sandy", sector: "food" });
});

test("the start screen takes no empty or one-letter answers", async ({ page }) => {
  await openHome(page, "en");
  const go = page.getByRole("button", { name: "Continue" });
  await page.locator("#brand-name").fill(".");
  await page.locator('#start label:has(input[name="sector"])').first().click();
  await expect(go).toBeDisabled();
  await page.locator("#brand-name").fill("Tidewater");
  await go.click();
  await page.locator("[data-pick='need:website']").click();
  await go.click();
  // Who it is for and how it should feel: one pick at least; "Other" needs their words.
  await expect(go).toBeDisabled();
  await page.locator("[data-pick='audience:other']").click();
  await page.locator("#audience-other").fill("a");
  await expect(go).toBeDisabled();
  await page.locator("#audience-other").fill("Surfers");
  await go.click();
  await expect(go).toBeDisabled();
  await page.locator("[data-pick='feel:calm']").click();
  await go.click();
  // Their own kind of website needs words too.
  await page.locator("[data-own='site']").click();
  await expect(go).toBeDisabled();
  await page.locator("#site-other").fill("A menu with online orders");
  await go.click();
  await page.locator('#start label:has(input[name="style"])').first().click();
  await go.click();
  // The brief: a sentence or two.
  await page.locator("#dream-field").fill("ok");
  await expect(page.locator("[data-brief-short]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await page.locator("#dream-field").fill("Linen for slow summers.");
  await expect(page.locator("[data-brief-short]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
});

test("a bot's setup: an optional question left empty is passed only with its own skip; a half answer is refused", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.clear();
    localStorage.setItem("sandy-lang", "en");
    localStorage.setItem("sandy-start-draft", JSON.stringify({ v: 1, savedAt: "", brand: { name: "Tidewater", needsName: false }, sector: "food", sectorOther: "", finished: true }));
  });
  await page.goto("/bots/setup?bots=invoices");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("h1")).toHaveText("Where can customers find you?");
  const go = page.getByRole("button", { name: "Continue" });
  await expect(go).toBeDisabled();
  await expect(page.locator("[data-setup-skip]")).toHaveText("I only work online");
  await page.locator("input[data-autofocus]").fill("a");
  await go.click();
  await expect(page.locator("[data-setup-error]")).toContainText("full address");
  await expect(page.locator("h1")).toHaveText("Where can customers find you?");
  await page.locator("input[data-autofocus]").fill("Moda Cd. 12, Kadıköy / İstanbul");
  await go.click();
  await expect(page.locator("h1")).toHaveText("Which number should customers call?");
});
