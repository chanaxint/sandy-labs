/**
 * Per-model prices (USD per 1M tokens) for cost estimates and reservations, so each
 * workspace's monthly cost limit can be enforced BEFORE a model call.
 *
 * Every entry says whether its price is `verified` and where it comes from:
 * - Claude: Anthropic's model table (Claude API skill, dated 2026-11-03), first-party API
 *   list prices. Verified. Update this table when prices change.
 * - OpenAI gpt-5.5: $5 / $30 appear in third-party reports only, NOT confirmed on OpenAI's
 *   pricing page. Unverified: kept for reference, never used to cost a call.
 *
 * Spend safety (`checkPrice`):
 * - verified table price → allowed, costed with it;
 * - otherwise, if the owner set SANDY_AI_PRICE_INPUT_PER_M and SANDY_AI_PRICE_OUTPUT_PER_M
 *   on the server (owner-confirmed) → allowed, costed with those;
 * - otherwise → BLOCKED: the assistant answers "not configured" with the reason, because a
 *   cost limit that can't see the spend is no limit.
 */
import type { AIUsage } from "./types";

export type ModelPrice = {
  inputPerM: number;
  outputPerM: number;
  /** Long-prompt tier: above `aboveInputTokens` input tokens, these prices apply instead. */
  longPrompt?: { aboveInputTokens: number; inputPerM: number; outputPerM: number };
};

export type PriceEntry = ModelPrice & { verified: boolean; source: string };

const ANTHROPIC_TABLE = "Anthropic model table (Claude API skill), dated 2026-11-03";

function claude(inputPerM: number, outputPerM: number, extra: Partial<ModelPrice> = {}): PriceEntry {
  return { inputPerM, outputPerM, ...extra, verified: true, source: ANTHROPIC_TABLE };
}

export const modelPrices: Record<string, PriceEntry> = {
  "claude-fable-5-2": claude(8, 40),
  "claude-mythos-5-2": claude(8, 40),
  "claude-fable-5-1": claude(10, 50),
  "claude-mythos-5-1": claude(10, 50),
  "claude-fable-5": claude(10, 50),
  "claude-opus-5-5": claude(4, 20),
  "claude-opus-5": claude(5, 25),
  "claude-opus-4-8": claude(5, 25),
  "claude-opus-4-7": claude(5, 25),
  "claude-opus-4-6": claude(5, 25),
  "claude-sonnet-5-5": claude(2, 10),
  "claude-sonnet-5": claude(2, 10),
  "claude-sonnet-4-6": claude(3, 15),
  "claude-haiku-5-5": claude(0.1, 0.5, { longPrompt: { aboveInputTokens: 100_000, inputPerM: 0.5, outputPerM: 2.5 } }),
  "claude-haiku-4-5": claude(1, 5),
  "gpt-5.5": {
    inputPerM: 5,
    outputPerM: 30,
    verified: false,
    source: "Third-party reports only; not confirmed on OpenAI's pricing page",
  },
};

/** @deprecated Use `modelPrices`; kept for existing imports. */
export const claudePrices = modelPrices;

/** Reads the owner-confirmed price override from an env-like record. */
export function priceOverrideFromEnv(env: Record<string, string | undefined>): ModelPrice | null {
  const input = parsePrice(env.SANDY_AI_PRICE_INPUT_PER_M);
  const output = parsePrice(env.SANDY_AI_PRICE_OUTPUT_PER_M);
  return input === null || output === null ? null : { inputPerM: input, outputPerM: output };
}

function parsePrice(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function bareModel(model: string): string {
  // Platform IDs can carry a prefix (e.g. Bedrock's "anthropic.claude-…").
  return model.replace(/^anthropic\./, "");
}

export type PriceCheck =
  | { ok: true; price: ModelPrice; basis: "verified" | "owner_confirmed"; source: string }
  | { ok: false; reason: "unverified" | "unknown"; detail: string };

/** Whether calls to `model` may run, and at which price (see the header). */
export function checkPrice(model: string, override: ModelPrice | null = null): PriceCheck {
  const entry = modelPrices[bareModel(model)];
  if (entry?.verified) {
    const price: ModelPrice = { inputPerM: entry.inputPerM, outputPerM: entry.outputPerM, ...(entry.longPrompt ? { longPrompt: entry.longPrompt } : {}) };
    return { ok: true, price, basis: "verified", source: entry.source };
  }
  if (override) return { ok: true, price: override, basis: "owner_confirmed", source: "SANDY_AI_PRICE_INPUT_PER_M / SANDY_AI_PRICE_OUTPUT_PER_M" };
  if (entry) {
    return { ok: false, reason: "unverified", detail: `The price of ${model} is not verified (${entry.source}).` };
  }
  return { ok: false, reason: "unknown", detail: `No price is known for ${model}.` };
}

/** The usable price for a model (verified, or owner-confirmed), else null. */
export function priceFor(model: string, override: ModelPrice | null = null): ModelPrice | null {
  const check = checkPrice(model, override);
  return check.ok ? check.price : null;
}

/** USD for one call, or null when the price is unknown. */
export function estimateCostUsd(usage: AIUsage, price: ModelPrice | null): number | null {
  if (!price) return null;
  const p = price.longPrompt && usage.inputTokens > price.longPrompt.aboveInputTokens ? price.longPrompt : price;
  return (usage.inputTokens * p.inputPerM + usage.outputTokens * p.outputPerM) / 1_000_000;
}

/** Local token estimate (no API call): about four characters per token. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
