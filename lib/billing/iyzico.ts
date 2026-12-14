import "server-only";
import { iyzicoAuthorization } from "./iyzicoAuth";
import { fromIyzicoStatus } from "./status";
import { iyzicoDate, readCharges, type IyzicoCharge } from "./charges";

export { iyzicoDate, type IyzicoCharge };
import type { BillingDetails } from "./customer";
import type { BotSubscriptionStatus } from "@/lib/db/types";

/**
 * iyzico's subscription API (the calls its official SDKs make; docs/billing-iyzico.md):
 *   IYZICO_API_KEY, IYZICO_SECRET_KEY   the merchant's keys (server only)
 *   IYZICO_BASE_URL                     https://sandbox-api.iyzipay.com (default) or https://api.iyzipay.com
 *   IYZICO_PRICING_PLANS                JSON: our offer id → iyzico pricing plan reference code
 * Until the keys are set nothing is called and the page says payments aren't open. Nothing
 * here believes the browser: every result is read back from iyzico's API.
 */

type Paid = Exclude<BotSubscriptionStatus, "trialing">;

const timeoutMs = 15_000;

function baseUrl(): string | null {
  const raw = process.env.IYZICO_BASE_URL || "https://sandbox-api.iyzipay.com";
  try {
    const u = new URL(raw);
    // Only iyzico's own hosts, over https: the keys are never sent anywhere else.
    if (u.protocol !== "https:" || !(u.hostname === "iyzipay.com" || u.hostname.endsWith(".iyzipay.com"))) return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function iyzicoConfigured(): boolean {
  return Boolean(process.env.IYZICO_API_KEY && process.env.IYZICO_SECRET_KEY && baseUrl());
}

export const iyzicoSandbox = () => (baseUrl() ?? "").includes("sandbox");

/** The pricing plan a paid offer is sold through, if the owner set one. */
export function planRefFor(offerId: string): string | null {
  try {
    const map = JSON.parse(process.env.IYZICO_PRICING_PLANS || "{}") as Record<string, unknown>;
    const ref = map[offerId];
    return typeof ref === "string" && /^[\w-]{1,100}$/.test(ref) ? ref : null;
  } catch {
    return null;
  }
}

type Answer = { status?: string; errorCode?: string; errorMessage?: string; [k: string]: unknown };

async function call(method: "GET" | "POST", path: string, body?: Record<string, unknown>): Promise<Answer | null> {
  const base = baseUrl();
  const key = process.env.IYZICO_API_KEY ?? "";
  const secret = process.env.IYZICO_SECRET_KEY ?? "";
  if (!base || !key || !secret) return null;
  const text = body ? JSON.stringify(body) : null;
  const { authorization, randomKey } = iyzicoAuthorization(key, secret, path, text);
  try {
    const res = await fetch(base + path, {
      method,
      headers: { authorization, "x-iyzi-rnd": randomKey, "content-type": "application/json", accept: "application/json" },
      body: text ?? undefined,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as Answer | null;
    if (!json || json.status !== "success") {
      // Logged without the request (no personal data): iyzico's own code and message.
      console.error("iyzico call failed", path.replace(/[\w-]{20,}/g, "…"), res.status, json?.errorCode ?? "", json?.errorMessage ?? "");
      return null;
    }
    return json;
  } catch {
    return null;
  }
}

export type CheckoutForm = { token: string; content: string; expiresAt: string };

/** Opens iyzico's subscription checkout form for one pricing plan (the card is entered there). */
export async function initCheckout(input: {
  conversationId: string;
  callbackUrl: string;
  planRef: string;
  locale: "tr" | "en";
  email: string;
  customer: BillingDetails;
}): Promise<CheckoutForm | null> {
  const c = input.customer;
  const address = { contactName: `${c.name} ${c.surname}`, city: c.city, country: "Turkey", address: c.address, ...(c.zipCode ? { zipCode: c.zipCode } : {}) };
  const answer = await call("POST", "/v2/subscription/checkoutform/initialize", {
    locale: input.locale,
    conversationId: input.conversationId,
    callbackUrl: input.callbackUrl,
    pricingPlanReferenceCode: input.planRef,
    subscriptionInitialStatus: "ACTIVE",
    customer: {
      name: c.name,
      surname: c.surname,
      identityNumber: c.identityNumber,
      email: input.email,
      gsmNumber: c.gsm,
      billingAddress: address,
      shippingAddress: address,
    },
  });
  const token = typeof answer?.token === "string" ? answer.token : null;
  const content = typeof answer?.checkoutFormContent === "string" ? answer.checkoutFormContent : null;
  if (!token || !content || token.length > 200) return null;
  // tokenExpireTime: seconds the form stays open (or an epoch time); 30 minutes if absent.
  const exp = typeof answer?.tokenExpireTime === "number" ? answer.tokenExpireTime : null;
  const expiresAt = exp && exp > 1e11 ? new Date(exp) : new Date(Date.now() + (exp && exp < 86_400 ? exp : 1800) * 1000);
  return { token, content, expiresAt: expiresAt.toISOString() };
}

export type IyzicoSubscription = { ref: string; customerRef: string | null; planRef: string | null; status: Paid; periodEnd: string | null; charges: IyzicoCharge[] };

function readSubscription(data: unknown): IyzicoSubscription | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const ref = typeof d.referenceCode === "string" ? d.referenceCode : null;
  const status = fromIyzicoStatus(d.subscriptionStatus);
  if (!ref || !status) return null;
  // The paid period: the latest successful order's end, else the subscription's own end.
  const orders = Array.isArray(d.subscriptionOrders) ? (d.subscriptionOrders as Record<string, unknown>[]) : [];
  const paidEnds = orders
    .filter((o) => o && o.orderStatus === "SUCCESS")
    .map((o) => iyzicoDate(o.endPeriod))
    .filter((x): x is string => Boolean(x))
    .sort();
  return {
    ref,
    customerRef: typeof d.customerReferenceCode === "string" ? d.customerReferenceCode : null,
    planRef: typeof d.pricingPlanReferenceCode === "string" ? d.pricingPlanReferenceCode : null,
    status,
    periodEnd: paidEnds.at(-1) ?? iyzicoDate(d.endDate),
    charges: readCharges(orders),
  };
}

/** The subscription a checkout form made, read from iyzico by its token. */
export async function retrieveCheckout(token: string): Promise<IyzicoSubscription | null> {
  if (!/^[\w-]{1,200}$/.test(token)) return null;
  const answer = await call("GET", `/v2/subscription/checkoutform/${encodeURIComponent(token)}`);
  return readSubscription(answer?.data);
}

/** One subscription as iyzico has it now. */
export async function retrieveSubscription(ref: string): Promise<IyzicoSubscription | null> {
  if (!/^[\w-]{1,100}$/.test(ref)) return null;
  const answer = await call("GET", `/v2/subscription/subscriptions/${encodeURIComponent(ref)}`);
  return readSubscription(answer?.data);
}

/** Cancels at iyzico (no further charges). True when iyzico said so. */
export async function cancelSubscription(ref: string): Promise<boolean> {
  if (!/^[\w-]{1,100}$/.test(ref)) return false;
  return (await call("POST", `/v2/subscription/subscriptions/${encodeURIComponent(ref)}/cancel`, {})) !== null;
}

/**
 * Opens iyzico's card-update form for a subscription (the new card is entered there; a
 * subscription waiting on a failed charge is charged again by iyzico with it). iyzico sends the
 * customer back to callbackUrl; the subscription is then read again from iyzico.
 */
export async function initCardUpdate(input: { ref: string; conversationId: string; callbackUrl: string; locale: "tr" | "en" }): Promise<string | null> {
  if (!/^[\w-]{1,100}$/.test(input.ref)) return null;
  const answer = await call("POST", "/v2/subscription/card-update/checkoutform/initialize/with-subscription", {
    locale: input.locale,
    conversationId: input.conversationId,
    callbackUrl: input.callbackUrl,
    subscriptionReferenceCode: input.ref,
  });
  return typeof answer?.checkoutFormContent === "string" ? answer.checkoutFormContent : null;
}
