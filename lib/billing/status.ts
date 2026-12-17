/**
 * Where a brand's bot subscription stands, and which bots it opens. Pure: the pages, the
 * engine calls and the unit tests share it.
 */
import type { BusinessBotId } from "@/lib/bots/ids";
import type { BotSubscriptionRow, BotSubscriptionStatus } from "@/lib/db/types";

/** iyzico's subscription statuses (iyzipay-java SubscriptionStatus) in ours. UPGRADED: replaced by another. */
export function fromIyzicoStatus(status: unknown): Exclude<BotSubscriptionStatus, "trialing"> | null {
  switch (status) {
    case "ACTIVE":
      return "active";
    case "PENDING":
      return "pending";
    case "UNPAID":
      return "past_due";
    case "MERCHANT_SUSPENDED":
      return "suspended";
    case "CANCELED":
    case "UPGRADED":
      return "canceled";
    case "EXPIRED":
      return "expired";
    default:
      return null;
  }
}

export type Standing =
  | { kind: "none" }
  | { kind: "trial"; endsAt: string; daysLeft: number }
  | { kind: "trial_over"; endedAt: string }
  | { kind: "paid"; status: "active" | "pending"; periodEnd: string | null; manual?: boolean }
  | { kind: "past_due" | "suspended" }
  /** Canceled, with time already paid for still to run: the bots work until then. */
  | { kind: "ending"; until: string }
  | { kind: "ended"; status: "canceled" | "expired" };

type Sub = Pick<BotSubscriptionRow, "status" | "trial_ends_at" | "current_period_end"> & { provider?: BotSubscriptionRow["provider"] };

export function standing(sub: Sub | null, now = Date.now()): Standing {
  if (!sub) return { kind: "none" };
  switch (sub.status) {
    case "trialing": {
      const end = Date.parse(sub.trial_ends_at ?? "");
      if (!Number.isFinite(end) || end <= now) return { kind: "trial_over", endedAt: sub.trial_ends_at ?? "" };
      return { kind: "trial", endsAt: sub.trial_ends_at!, daysLeft: Math.ceil((end - now) / 86_400_000) };
    }
    case "active":
    case "pending": {
      // Paid by hand (0014): open until the last paid moment, then ended.
      if (sub.provider === "manual") {
        const until = Date.parse(sub.current_period_end ?? "");
        if (!Number.isFinite(until) || until <= now) return { kind: "ended", status: "expired" };
        return { kind: "paid", status: "active", periodEnd: sub.current_period_end, manual: true };
      }
      return { kind: "paid", status: sub.status, periodEnd: sub.current_period_end };
    }
    case "past_due":
    case "suspended":
      return { kind: sub.status };
    case "canceled": {
      const until = Date.parse(sub.current_period_end ?? "");
      if (Number.isFinite(until) && until > now) return { kind: "ending", until: sub.current_period_end! };
      return { kind: "ended", status: "canceled" };
    }
    default:
      return { kind: "ended", status: sub.status };
  }
}

/**
 * The bots a subscription lets work: during the trial and while paid. iyzico's PENDING (held
 * before its first charge) counts as paid: iyzico took the card. A failed charge stops them
 * (no grace period: the owner decides whether there is one). A canceled subscription keeps
 * them until the end of the period already paid for.
 */
export function botsWithAccess(sub: (Sub & Pick<BotSubscriptionRow, "bots">) | null, now = Date.now()): BusinessBotId[] {
  const s = standing(sub, now);
  return s.kind === "trial" || s.kind === "paid" || s.kind === "ending" ? sub!.bots : [];
}
