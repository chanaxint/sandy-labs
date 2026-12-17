import { expect, test } from "@playwright/test";
import { eurTry, liraFor, noLimits, offerById, offers, trialDays, trialLimits } from "@/lib/billing/catalog";
import { engineLimits, limitsFor, monthStart } from "@/lib/billing/limits";
import { billingDetailsSchema, trMobile, validTckn } from "@/lib/billing/customer";
import { iyzicoAuthorization } from "@/lib/billing/iyzicoAuth";
import { botsWithAccess, fromIyzicoStatus, standing } from "@/lib/billing/status";
import { chargeStatus, iyzicoDate, readCharges } from "@/lib/billing/charges";
import { accessOf, cleanBots, monthsAhead, offerFor } from "@/lib/internal/customers";
import { renewalEmail, teamNoticeEmail, usageEmail, usageShare } from "@/lib/billing/noticeEmails";

test("the iyzico signature is the one its official SDK makes (iyzipay-node 2.0.71)", () => {
  const body = JSON.stringify({ locale: "tr", conversationId: "c1", pricingPlanReferenceCode: "p1" });
  const { authorization } = iyzicoAuthorization("sandbox-key", "sandbox-secret", "/v2/subscription/checkoutform/initialize", body, "rnd123");
  // The value iyzipay's own generateAuthorizationHeaderV2 gives for the same input.
  expect(authorization).toBe(
    "IYZWSv2 YXBpS2V5OnNhbmRib3gta2V5JnJhbmRvbUtleTpybmQxMjMmc2lnbmF0dXJlOjBlYmI2OTM1MTBmZTZiMDMzOWUxNDdmYWRjOWYzOGU3YjE2ZWI2MDlmYmNjMmViNWFkNDU0MGUwODEwZDAwZWI=",
  );
  // The query string is never signed.
  const a = iyzicoAuthorization("k", "s", "/v2/subscription/subscriptions?page=1", null, "r").authorization;
  const b = iyzicoAuthorization("k", "s", "/v2/subscription/subscriptions", null, "r").authorization;
  expect(a).toBe(b);
});

test("the packages: three, a 7-day trial, prices and limits from docs/bot-pricing.md", () => {
  expect(trialDays).toBe(7);
  expect(offers.map((o) => o.id)).toEqual(["bots-money", "bots-people", "bots-growth", "bots-brand"]);
  // Listed in euro; charged in lira at the planning rate, rounded to 10 TL.
  expect(offers.map((o) => o.price?.eur)).toEqual([29, 19, 24, 39]);
  expect(offers.map((o) => o.price?.try)).toEqual([1610, 1050, 1330, 2160]);
  expect(liraFor(29)).toBe(Math.round((29 * eurTry) / 10) * 10);
  // Every package can do the work of its bots: files for the file bots, replies for the assistant.
  for (const o of offers) {
    expect(o.limits.aiUsd).toBeGreaterThan(0);
    if (o.bots.some((b) => b !== "assistant")) expect(o.limits.documents).toBeGreaterThan(0);
    expect(o.limits.chatReplies > 0).toBe(o.bots.includes("assistant"));
  }
  expect(offerById("bots-money")?.bots).toEqual(["invoices", "collections", "quotes", "reports", "orders"]);
  expect(offerById("nope")).toBeNull();
});

test("iyzico's statuses in ours; unknown ones are refused", () => {
  expect(fromIyzicoStatus("ACTIVE")).toBe("active");
  expect(fromIyzicoStatus("UNPAID")).toBe("past_due");
  expect(fromIyzicoStatus("UPGRADED")).toBe("canceled");
  expect(fromIyzicoStatus("MERCHANT_SUSPENDED")).toBe("suspended");
  expect(fromIyzicoStatus("active")).toBeNull();
  expect(fromIyzicoStatus(undefined)).toBeNull();
});

test("access: during the trial and while paid, never after a failed charge or the trial's end", () => {
  const now = Date.parse("2026-12-14T12:00:00Z");
  const base = { bots: ["invoices" as const], current_period_end: null };
  const trial = { ...base, status: "trialing" as const, trial_ends_at: "2026-12-17T12:00:00Z" };
  expect(standing(trial, now)).toEqual({ kind: "trial", endsAt: trial.trial_ends_at, daysLeft: 3 });
  expect(botsWithAccess(trial, now)).toEqual(["invoices"]);
  const over = { ...trial, trial_ends_at: "2026-12-14T11:59:00Z" };
  expect(standing(over, now).kind).toBe("trial_over");
  expect(botsWithAccess(over, now)).toEqual([]);
  expect(botsWithAccess({ ...base, status: "active", trial_ends_at: null }, now)).toEqual(["invoices"]);
  expect(botsWithAccess({ ...base, status: "past_due", trial_ends_at: null }, now)).toEqual([]);
  expect(botsWithAccess({ ...base, status: "canceled", trial_ends_at: null }, now)).toEqual([]);
  expect(botsWithAccess(null, now)).toEqual([]);
  // Canceled: the bots keep working until the end of the period already paid for, not after.
  const canceled = { ...base, status: "canceled" as const, trial_ends_at: null, current_period_end: "2026-12-20T00:00:00Z" };
  expect(standing(canceled, now)).toEqual({ kind: "ending", until: "2026-12-20T00:00:00Z" });
  expect(botsWithAccess(canceled, now)).toEqual(["invoices"]);
  expect(standing(canceled, Date.parse("2026-12-20T00:00:01Z"))).toEqual({ kind: "ended", status: "canceled" });
  expect(botsWithAccess(canceled, Date.parse("2026-12-20T00:00:01Z"))).toEqual([]);
  expect(botsWithAccess({ ...base, status: "expired", trial_ends_at: null, current_period_end: "2026-12-20T00:00:00Z" }, now)).toEqual([]);
});

test("billing details: a real T.C. number, a Turkish mobile, a full address", () => {
  expect(validTckn("10000000146")).toBe(true);
  expect(validTckn("10000000145")).toBe(false);
  expect(validTckn("01234567890")).toBe(false);
  expect(trMobile("0532 123 45 67")).toBe("+905321234567");
  expect(trMobile("+90 532 123 45 67")).toBe("+905321234567");
  expect(trMobile("0212 123 45 67")).toBeNull();
  const ok = billingDetailsSchema.safeParse({ name: "Ayşe", surname: "Demir", gsm: "05321234567", identityNumber: "10000000146", city: "İzmir", address: "Kıbrıs Şehitleri Cd. No: 12, Alsancak" });
  expect(ok.success && ok.data.gsm).toBe("+905321234567");
  expect(billingDetailsSchema.safeParse({ name: "A", surname: "Demir", gsm: "05321234567", identityNumber: "10000000146", city: "İzmir", address: "x" }).success).toBe(false);
});

test("charges are read from iyzico's orders: newest first, only known fields, honest statuses", () => {
  const charges = readCharges([
    { startPeriod: 1767225600000, endPeriod: 1769904000000, price: 1490, currencyCode: "TRY", orderStatus: "SUCCESS", orderPaymentAttempts: [{ paymentId: 1 }] },
    { startPeriod: "1769904000000", endPeriod: "1772323200000", price: "1490.0", currencyCode: "TRY", orderStatus: "FAILED" },
    { startPeriod: null, price: -5, currencyCode: "try", orderStatus: "SUBSCRIPTION_CANCELED" },
    { orderStatus: "WAITING" },
  ]);
  expect(charges.map((c) => c.status)).toEqual(["failed", "paid", "other", "waiting"]);
  expect(charges[0]).toEqual({ from: "2026-02-01T00:00:00.000Z", to: "2026-03-01T00:00:00.000Z", amount: 1490, currency: "TRY", status: "failed" });
  expect(charges[2]).toEqual({ from: null, to: null, amount: null, currency: null, status: "other" });
  expect(Object.keys(charges[1])).not.toContain("orderPaymentAttempts");
  expect(chargeStatus("QUEUED")).toBe("waiting");
  expect(iyzicoDate("2026-01-05 10:00:00")).toMatch(/^2026-01-05T/);
  expect(iyzicoDate("nonsense")).toBeNull();
});

test("limits: the trial's, the package's while paid or ending, none otherwise; months in Istanbul", () => {
  const now = Date.parse("2026-12-14T12:00:00Z");
  const sub = { offer: "bots-people", trial_ends_at: null, current_period_end: "2027-01-14T00:00:00Z" };
  expect(limitsFor(null, now)).toEqual(noLimits);
  expect(limitsFor({ ...sub, status: "trialing", trial_ends_at: "2026-12-20T00:00:00Z" }, now)).toEqual(trialLimits);
  expect(limitsFor({ ...sub, status: "trialing", trial_ends_at: "2026-12-01T00:00:00Z" }, now)).toEqual(noLimits);
  expect(limitsFor({ ...sub, status: "active" }, now)).toEqual(offerById("bots-people")!.limits);
  expect(limitsFor({ ...sub, status: "canceled" }, now)).toEqual(offerById("bots-people")!.limits);
  expect(limitsFor({ ...sub, status: "past_due" }, now)).toEqual(noLimits);
  expect(limitsFor({ ...sub, offer: "gone", status: "active" }, now)).toEqual(noLimits);
  expect(engineLimits(offerById("bots-people")!.limits)).toEqual({ chat_replies: 2000, ai_usd: 8 });
  // 1 December 00:00 in Istanbul is 30 November 21:00 UTC.
  expect(monthStart(now)).toBe("2026-11-30T21:00:00.000Z");
  expect(monthStart(Date.parse("2026-11-30T22:30:00Z"))).toBe("2026-11-30T21:00:00.000Z");
  expect(monthStart(Date.parse("2026-11-30T20:30:00Z"))).toBe("2026-10-31T21:00:00.000Z");
});

test("the trial-ending e-mail says only what is true, in the owner's language", async () => {
  const { trialEndingEmail } = await import("@/lib/billing/trialEmail");
  const base = { brand: "Lale Çiçek", endsAt: "2026-12-15T09:00:00Z", botsUrl: "https://x.test/workspace/w/bots", contactUrl: "https://x.test/contact" };
  const tr = trialEndingEmail({ ...base, lang: "tr", canSubscribe: true });
  expect(tr.subject).toBe("Lale Çiçek için ücretsiz deneme yakında bitiyor");
  expect(tr.text).toContain("15 Aralık 12:00");
  expect(tr.text).toContain("hiçbir ücret çekilmez");
  expect(tr.text).toContain(base.botsUrl);
  expect(tr.text).not.toMatch(/TL|₺|\d+[.,]\d{2}/);
  const en = trialEndingEmail({ ...base, brand: null, lang: "en", canSubscribe: false });
  expect(en.subject).toBe("The free trial for your brand ends soon");
  expect(en.text).toContain("Subscriptions aren't open yet");
  expect(en.text).toContain(base.contactUrl);
  expect(en.text).not.toContain(base.botsUrl);
});

test("paid by hand (0014): open until the last paid moment, then ended; a set of its own adds up its packages' limits", () => {
  const now = Date.parse("2026-12-17T09:00:00Z");
  const row = { status: "active" as const, trial_ends_at: null, provider: "manual" as const, offer: "bots-custom", bots: ["assistant", "invoices"] as ("assistant" | "invoices")[] };
  const open = { ...row, current_period_end: "2027-01-17T20:59:59Z" };
  expect(standing(open, now)).toEqual({ kind: "paid", status: "active", periodEnd: open.current_period_end, manual: true });
  expect(botsWithAccess(open, now)).toEqual(["assistant", "invoices"]);
  const lapsed = { ...row, current_period_end: "2026-12-16T20:59:59Z" };
  expect(standing(lapsed, now)).toEqual({ kind: "ended", status: "expired" });
  expect(botsWithAccess(lapsed, now)).toEqual([]);
  expect(limitsFor(lapsed, now)).toEqual(noLimits);
  // assistant → "Customers & team", invoices → "Money matters": both packages' limits.
  const money = offerById("bots-money")!.limits;
  const people = offerById("bots-people")!.limits;
  expect(limitsFor(open, now)).toEqual({ documents: money.documents + people.documents, chatReplies: money.chatReplies + people.chatReplies, aiUsd: money.aiUsd + people.aiUsd });
  // An iyzico row is iyzico's word: its period end is not checked here.
  expect(standing({ ...lapsed, provider: "iyzico" }, now).kind).toBe("paid");
});

test("the Customers page: a package's exact bots name it, anything else is a set of its own; quick days by month", () => {
  expect(offerFor(["collections", "invoices", "quotes", "reports", "orders"])).toBe("bots-money");
  expect(offerFor(["invoices"])).toBe("bots-custom");
  expect(cleanBots(["orders", "nope", "assistant"])).toEqual(["assistant", "orders"]);
  expect(monthsAhead(1, new Date("2026-01-31T10:00:00Z"))).toBe("2026-02-28");
  expect(monthsAhead(12, new Date("2026-12-17T10:00:00Z"))).toBe("2027-12-17");
  const brand = { workspace_id: "w", brand_name: "X", sector: null, created_at: "", owner_email: null, offer: null, bots: null, note: null, installs: [] };
  const now = Date.parse("2026-12-17T09:00:00Z");
  expect(accessOf({ ...brand, status: null, provider: null, trial_ends_at: null, current_period_end: null }, now).kind).toBe("none");
  expect(accessOf({ ...brand, status: "trialing", provider: null, trial_ends_at: "2026-12-10T00:00:00Z", current_period_end: null }, now).kind).toBe("trial_over");
  expect(accessOf({ ...brand, status: "active", provider: "manual", trial_ends_at: null, current_period_end: "2027-01-01T00:00:00Z" }, now)).toEqual({ kind: "manual", until: "2027-01-01T00:00:00Z" });
});

test("notices: the nearer of the two limits counts; the e-mails say the share, the day and what happens", () => {
  expect(usageShare({ aiUsd: 12, aiUsdLimit: 15, chatReplies: 100, chatRepliesLimit: 1000 })).toBe(80);
  expect(usageShare({ aiUsd: 1, aiUsdLimit: 15, chatReplies: 950, chatRepliesLimit: 1000 })).toBe(95);
  expect(usageShare({ aiUsd: 20, aiUsdLimit: 15, chatReplies: 0, chatRepliesLimit: null })).toBe(100);
  const u = usageEmail({ brand: "Ekin Gıda", lang: "tr", percent: 85, botsUrl: "https://x/b", contactUrl: "https://x/c" });
  expect(u.subject).toBe("Ekin Gıda: bu ayın bot kullanımı %85");
  expect(u.text).toContain("adını ve telefonunu");
  const r = renewalEmail({ brand: null, lang: "en", until: "2027-01-17T20:59:59Z", botsUrl: "https://x/b", contactUrl: "https://x/c" });
  expect(r.subject).toBe("your brand's bots: paid time ends on 17 January 2027");
  expect(teamNoticeEmail("renewal", { brand: "Konak", owner: "k@x.test", until: "2027-01-17T20:59:59Z", customersUrl: "https://x/i" }).text).toContain("17 Ocak 2027");
});
