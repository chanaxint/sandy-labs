/**
 * The app's AI provider, from the server's environment (see lib/ai/config.ts for the
 * variables). Returns null when no key is set: callers answer "not connected yet" and
 * never fake output. Server only: this is where the API keys are read.
 */
import "server-only";
import { createAnthropicProvider } from "./anthropic";
import { resolveAIConfig, type AIConfig } from "./config";
import { createOpenAIProvider } from "./openai";
import type { AIProvider } from "./types";

let cached: { signature: string; provider: AIProvider } | null = null;

export function createProvider(config: AIConfig): AIProvider {
  switch (config.provider) {
    case "anthropic":
      return createAnthropicProvider({ apiKey: config.apiKey, model: config.model, priceOverride: config.priceOverride });
    case "openai":
      return createOpenAIProvider({ apiKey: config.apiKey, model: config.model, priceOverride: config.priceOverride });
  }
}

export function getProvider(): AIProvider | null {
  const config = resolveAIConfig(process.env);
  if (!config) {
    cached = null;
    return null;
  }
  // Reuse the SDK client while the configuration is unchanged.
  const signature = JSON.stringify([config.provider, config.apiKey, config.model, config.priceOverride]);
  if (cached?.signature !== signature) cached = { signature, provider: createProvider(config) };
  return cached.provider;
}
