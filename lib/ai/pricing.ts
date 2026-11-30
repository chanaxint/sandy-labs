/**
 * Per-model prices (USD per 1M tokens) for cost estimates, so each workspace's monthly
 * cost limit can be enforced.
 *
 * - Claude: Anthropic's first-party API list prices (Claude API skill model table,
 *   cached 2026-11-03). Update this table when prices change.
 * - Any other model (OpenAI, …): no price is built in, on purpose (we don't invent
 *   figures). Set `SANDY_AI_PRICE_INPUT_PER_M` and `SANDY_AI_PRICE_OUTPUT_PER_M` on the
 *   server; they apply to models missing from the table.
 * - Unknown price → `estimateCostUsd` returns null. The assistant then records cost 0 for
 *   that call and the workspace is held by its monthly TOKEN cap only (the cost cap can't
 *   see spend it can't price).
 */
import type { AIUsage } from "./types";

export type ModelPrice = {
  inputPerM: number;
  outputPerM: number;
  /** Long-prompt tier: above `aboveInputTokens` input tokens, these prices apply instead. */
  longPrompt?: { aboveInputTokens: number; inputPerM: number; outputPerM: number };
};

export const claudePrices: Record<string, ModelPrice> = {
  "claude-fable-5-2": { inputPerM: 8, outputPerM: 40 },
  "claude-mythos-5-2": { inputPerM: 8, outputPerM: 40 },
  "claude-fable-5-1": { inputPerM: 10, outputPerM: 50 },
  "claude-mythos-5-1": { inputPerM: 10, outputPerM: 50 },
  "claude-fable-5": { inputPerM: 10, outputPerM: 50 },
  "claude-opus-5-5": { inputPerM: 4, outputPerM: 20 },
  "claude-opus-5": { inputPerM: 5, outputPerM: 25 },
  "claude-opus-4-8": { inputPerM: 5, outputPerM: 25 },
  "claude-opus-4-7": { inputPerM: 5, outputPerM: 25 },
  "claude-opus-4-6": { inputPerM: 5, outputPerM: 25 },
  "claude-sonnet-5-5": { inputPerM: 2, outputPerM: 10 },
  "claude-sonnet-5": { inputPerM: 2, outputPerM: 10 },
  "claude-sonnet-4-6": { inputPerM: 3, outputPerM: 15 },
  "claude-haiku-5-5": { inputPerM: 0.1, outputPerM: 0.5, longPrompt: { aboveInputTokens: 100_000, inputPerM: 0.5, outputPerM: 2.5 } },
  "claude-haiku-4-5": { inputPerM: 1, outputPerM: 5 },
};

/** Reads the optional price override for non-table models from an env-like record. */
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

/** The price for a model: the built-in table first, then the env override, else null. */
export function priceFor(model: string, override: ModelPrice | null = null): ModelPrice | null {
  // Platform IDs can carry a prefix (e.g. Bedrock's "anthropic.claude-…").
  const bare = model.replace(/^anthropic\./, "");
  return claudePrices[bare] ?? override ?? null;
}

/** USD for one call, or null when the price is unknown. */
export function estimateCostUsd(usage: AIUsage, price: ModelPrice | null): number | null {
  if (!price) return null;
  const p = price.longPrompt && usage.inputTokens > price.longPrompt.aboveInputTokens ? price.longPrompt : price;
  return (usage.inputTokens * p.inputPerM + usage.outputTokens * p.outputPerM) / 1_000_000;
}
