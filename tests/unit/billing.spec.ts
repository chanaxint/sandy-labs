import { expect, test } from "@playwright/test";
import { offerById, offers, trialDays } from "@/lib/billing/catalog";
import { billingDetailsSchema, trMobile, validTckn } from "@/lib/billing/customer";
import { iyzicoAuthorization } from "@/lib/billing/iyzicoAuth";
import { botsWithAccess, fromIyzicoStatus, standing } from "@/lib/billing/status";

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

test("the packages: three, a 7-day trial, no price made up", () => {
  expect(trialDays).toBe(7);
  expect(offers.map((o) => o.id)).toEqual(["bots-money", "bots-people", "bots-growth"]);
  expect(offers.every((o) => o.price === null)).toBe(true);
  expect(offerById("bots-money")?.bots).toEqual(["invoices", "collections", "quotes", "reports"]);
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
