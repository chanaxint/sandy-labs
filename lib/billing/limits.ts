/**
 * What a workspace's bots may do this month, from its subscription (lib/billing/catalog.ts):
 * the trial's limits during the trial, the package's while paid (or until a canceled plan's
 * paid time runs out), nothing otherwise. Pure.
 */
import type { BotSubscriptionRow } from "@/lib/db/types";
import { customLimits, customOfferId, noLimits, offerById, trialLimits, type Limits } from "./catalog";
import { standing } from "./status";

type Sub = Pick<BotSubscriptionRow, "status" | "trial_ends_at" | "current_period_end" | "offer"> &
  Partial<Pick<BotSubscriptionRow, "bots" | "provider">>;

export function limitsFor(sub: Sub | null, now = Date.now()): Limits {
  const s = standing(sub, now);
  if (s.kind === "trial") return trialLimits;
  if (s.kind === "paid" || s.kind === "ending") {
    if (sub!.offer === customOfferId) return customLimits(sub!.bots ?? []);
    return offerById(sub!.offer)?.limits ?? noLimits;
  }
  return noLimits;
}

/** The first moment of this calendar month in Istanbul (UTC+3, no daylight saving), as ISO. */
export function monthStart(now = Date.now()): string {
  const local = new Date(now + 3 * 3_600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - 3 * 3_600_000).toISOString();
}

/** The engine's share of the limits, sent with a bot's settings and when it is put to work. */
export function engineLimits(l: Limits): { chat_replies: number; ai_usd: number } {
  return { chat_replies: l.chatReplies, ai_usd: l.aiUsd };
}
