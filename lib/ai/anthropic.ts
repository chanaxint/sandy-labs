/**
 * Claude behind the `AIProvider` surface, via the official SDK (@anthropic-ai/sdk).
 *
 * - Default model `claude-opus-5-5` (override: SANDY_AI_MODEL), adaptive thinking, depth set
 *   with `output_config.effort` per call ("low" routing, "medium" specialists).
 * - Structured outputs with `client.beta.messages.parse` + `betaZodOutputFormat`.
 * - Refusals: models with server-side fallback get `fallbacks: "default"` (beta
 *   `server-side-fallback-2026-07-01`), so a policy decline is re-run on the model Anthropic
 *   recommends for that category inside the same call. A `stop_reason: "refusal"` that
 *   still comes back means the whole chain declined; it is checked before reading content.
 * - Errors are mapped from the SDK's typed error classes, never by matching messages.
 *
 * The API key is passed in by lib/ai/registry.ts (server only); this file reads no env.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BetaMessage, MessageCreateParamsNonStreaming } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { estimateCostUsd, priceFor, type ModelPrice } from "./pricing";
import {
  AIProviderError,
  type AIProvider,
  type AIStopReason,
  type AIUsage,
  type GenerateObjectInput,
  type GenerateObjectResult,
  type GenerateTextInput,
  type GenerateTextResult,
} from "./types";

export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";
/** Non-streaming ceiling that stays well under the SDK's HTTP timeout. */
const DEFAULT_MAX_TOKENS = 16_000;

/** Models that accept server-side refusal fallback (Haiku has none: don't send it there). */
function supportsServerFallback(model: string): boolean {
  return /^claude-(opus-5|fable-5|mythos-5|sonnet-5-5)/.test(model);
}

/** Models that take adaptive thinking + `output_config.effort` (4.6 and later, minus Haiku 4.5). */
function supportsAdaptiveThinking(model: string): boolean {
  return /^claude-(opus-(4-[6-9]|5)|sonnet-(4-6|5)|haiku-5|fable-|mythos-)/.test(model);
}

export type AnthropicProviderOptions = {
  apiKey: string;
  model?: string;
  /** Price for models missing from the built-in Claude table. */
  priceOverride?: ModelPrice | null;
  /** For tests or proxies; normally unset. */
  baseURL?: string;
};

export function createAnthropicProvider(options: AnthropicProviderOptions): AIProvider {
  const client = new Anthropic({ apiKey: options.apiKey, baseURL: options.baseURL });
  const model = options.model ?? DEFAULT_CLAUDE_MODEL;
  const priceOverride = options.priceOverride ?? null;

  function baseParams(input: { system: string; messages: GenerateTextInput["messages"]; maxTokens?: number; effort?: GenerateTextInput["effort"] }) {
    const params: MessageCreateParamsNonStreaming = {
      model,
      max_tokens: input.maxTokens ?? DEFAULT_MAX_TOKENS,
      system: input.system,
      messages: input.messages.map((m) => ({ role: m.role, content: m.content })),
      // The system prompt and brand context are the stable prefix; cache it when long enough.
      cache_control: { type: "ephemeral" },
    };
    if (supportsAdaptiveThinking(model)) {
      params.thinking = { type: "adaptive" };
      if (input.effort) params.output_config = { effort: input.effort };
    }
    if (supportsServerFallback(model)) {
      params.betas = [FALLBACK_BETA];
      params.fallbacks = "default";
    }
    return params;
  }

  return {
    id: "anthropic",
    model,

    async generateText(input: GenerateTextInput): Promise<GenerateTextResult> {
      const response = await call(() => client.beta.messages.create(baseParams(input)));
      const usage = usageOf(response);
      const stopReason = stopReasonOf(response);
      if (stopReason === "refusal") throw refusal(response, usage);
      const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      return { text, usage, model: response.model, stopReason };
    },

    async generateObject<T>(input: GenerateObjectInput<T>): Promise<GenerateObjectResult<T>> {
      const base = baseParams(input);
      const response = await call(() =>
        client.beta.messages.parse({
          ...base,
          output_config: { ...base.output_config, format: betaZodOutputFormat(input.schema) },
        }),
      );
      const usage = usageOf(response);
      const stopReason = stopReasonOf(response);
      if (stopReason === "refusal") throw refusal(response, usage);
      if (stopReason === "max_tokens") {
        throw new AIProviderError("truncated", "The model ran out of output tokens before finishing.", { usage, model: response.model });
      }
      const parsed = response.parsed_output as T | null;
      if (parsed === null || parsed === undefined) {
        throw new AIProviderError("invalid_output", "The model's answer did not match the expected shape.", { usage, model: response.model });
      }
      return { object: parsed, usage, model: response.model };
    },

    estimateCostUsd(usage: AIUsage, servedModel: string): number | null {
      return estimateCostUsd(usage, priceFor(servedModel, priceOverride));
    },
  };
}

function usageOf(response: BetaMessage): AIUsage {
  const u = response.usage;
  // Cache writes and reads are input too; counting them at the plain input rate keeps the
  // token cap honest (cost is approximate: reads cost less, writes a little more).
  const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  return { inputTokens: input, outputTokens: u.output_tokens };
}

function stopReasonOf(response: BetaMessage): AIStopReason {
  switch (response.stop_reason) {
    case "end_turn":
    case "stop_sequence":
      return "end";
    case "max_tokens":
      return "max_tokens";
    case "refusal":
      return "refusal";
    default:
      return "other";
  }
}

function refusal(response: BetaMessage, usage: AIUsage): AIProviderError {
  const category = response.stop_details?.category ?? null;
  return new AIProviderError("refusal", `The model declined this request${category ? ` (${category})` : ""}.`, { usage, model: response.model });
}

/** Runs one SDK call and maps its typed errors to `AIProviderError`. */
async function call<R>(fn: () => Promise<R>): Promise<R> {
  try {
    return await fn();
  } catch (error) {
    throw mapError(error);
  }
}

function mapError(error: unknown): AIProviderError {
  if (error instanceof AIProviderError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AIProviderError("auth", "The Claude API key was rejected.", { cause: error });
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new AIProviderError("rate_limit", "Claude API rate limit reached.", { retryable: true, cause: error });
  }
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.NotFoundError || error instanceof Anthropic.UnprocessableEntityError) {
    return new AIProviderError("bad_request", "The Claude API rejected the request.", { cause: error });
  }
  if (error instanceof Anthropic.InternalServerError) {
    return new AIProviderError("unavailable", "The Claude API is temporarily unavailable.", { retryable: true, cause: error });
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AIProviderError("connection", "Could not reach the Claude API.", { retryable: true, cause: error });
  }
  if (error instanceof Anthropic.APIError) {
    const retryable = typeof error.status === "number" && error.status >= 500;
    return new AIProviderError(retryable ? "unavailable" : "unknown", `Claude API error${error.status ? ` ${error.status}` : ""}.`, { retryable, cause: error });
  }
  if (error instanceof Anthropic.AnthropicError) {
    // e.g. the SDK failed to parse the structured output.
    return new AIProviderError("invalid_output", "The model's answer could not be read.", { cause: error });
  }
  return new AIProviderError("unknown", "Unexpected error while calling Claude.", { cause: error });
}
