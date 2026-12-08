/**
 * Which AI provider the app uses, decided from environment variables. Pure (takes the env
 * as an argument) so it can be tested; lib/ai/registry.ts calls it with `process.env` on
 * the server.
 *
 *   SANDY_AI_PROVIDER   "anthropic" | "openai" (optional: without it, the first provider
 *                       with a key wins, Anthropic first)
 *   ANTHROPIC_API_KEY   key for Claude
 *   OPENAI_API_KEY      key for OpenAI
 *   SANDY_AI_MODEL      optional model override (default claude-opus-5-5 / gpt-5.5)
 *   SANDY_AI_PRICE_INPUT_PER_M, SANDY_AI_PRICE_OUTPUT_PER_M
 *                       owner-confirmed USD per 1M tokens for a model without a verified
 *                       price (required for such a model: without it calls are blocked)
 *
 * No key for the chosen provider → null: the app says the assistant is not connected yet.
 * It never fakes an answer.
 */
import { priceOverrideFromEnv, type ModelPrice } from "./pricing";

export type AIProviderId = "anthropic" | "openai";

export type AIConfig = { provider: AIProviderId; apiKey: string; model: string | undefined; priceOverride: ModelPrice | null };

export function resolveAIConfig(env: Record<string, string | undefined>): AIConfig | null {
  const requested = env.SANDY_AI_PROVIDER?.trim().toLowerCase() || undefined;
  const keys: Record<AIProviderId, string | undefined> = {
    anthropic: env.ANTHROPIC_API_KEY?.trim() || undefined,
    openai: env.OPENAI_API_KEY?.trim() || undefined,
  };

  let provider: AIProviderId | undefined;
  if (requested === undefined) provider = keys.anthropic ? "anthropic" : keys.openai ? "openai" : undefined;
  else if (requested === "anthropic" || requested === "openai") provider = requested;
  else return null; // an unknown provider name is a configuration error, not a silent fallback

  if (!provider) return null;
  const apiKey = keys[provider];
  if (!apiKey) return null;

  return { provider, apiKey, model: env.SANDY_AI_MODEL?.trim() || undefined, priceOverride: priceOverrideFromEnv(env) };
}
