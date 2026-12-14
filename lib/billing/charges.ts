/** Reading iyzico's answers without side effects (unit-tested; used by lib/billing/iyzico.ts). */

/** iyzico sends dates as epoch milliseconds (a number or digits) or as text. */
export function iyzicoDate(v: unknown): string | null {
  if (typeof v === "number" && Number.isFinite(v)) return new Date(v).toISOString();
  if (typeof v === "string" && v) {
    const t = /^\d{12,14}$/.test(v) ? Number(v) : Date.parse(v.replace(" ", "T"));
    return Number.isFinite(t) ? new Date(t).toISOString() : null;
  }
  return null;
}

/**
 * One charge of a subscription as iyzico lists it (its orders): the period it pays for, the
 * amount and how it went. Only what the customer needs; no card or payment ids.
 */
export type IyzicoCharge = { from: string | null; to: string | null; amount: number | null; currency: string | null; status: "paid" | "failed" | "waiting" | "other" };

export function chargeStatus(v: unknown): IyzicoCharge["status"] {
  if (v === "SUCCESS") return "paid";
  if (v === "FAILED") return "failed";
  if (v === "WAITING" || v === "PROCESSING" || v === "QUEUED") return "waiting";
  return "other";
}

export function readCharges(orders: Record<string, unknown>[]): IyzicoCharge[] {
  return orders
    .filter((o) => o && typeof o === "object")
    .map((o) => {
      const price = typeof o.price === "number" ? o.price : typeof o.price === "string" ? Number(o.price) : NaN;
      return {
        from: iyzicoDate(o.startPeriod),
        to: iyzicoDate(o.endPeriod),
        amount: Number.isFinite(price) && price >= 0 ? price : null,
        currency: typeof o.currencyCode === "string" && /^[A-Z]{3}$/.test(o.currencyCode) ? o.currencyCode : null,
        status: chargeStatus(o.orderStatus),
      };
    })
    .sort((a, b) => (b.from ?? "").localeCompare(a.from ?? ""))
    .slice(0, 24);
}

