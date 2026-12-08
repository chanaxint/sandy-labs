/**
 * OpenAI behind the `AIProvider` surface, via the official `openai` package and its
 * Responses API (`client.responses.create` / `client.responses.parse` with `zodTextFormat`).
 *
 * The default model (`gpt-5.5`, the one in the package README) can be replaced with
 * SANDY_AI_MODEL. No OpenAI prices are built in: set SANDY_AI_PRICE_INPUT_PER_M /
 * SANDY_AI_PRICE_OUTPUT_PER_M, otherwise costs are unknown and token caps apply
 * (lib/ai/pricing.ts). gpt-5.5's reported price is unverified, so without the owner-confirmed
 * env prices the assistant stays blocked ("not configured"). Timeouts and retries work as in
 * lib/ai/anthropic.ts (SDK retries only retryable errors; per-call timeout + AbortSignal).
 * The API key is passed in by lib/ai/registry.ts; no env is read here.
 */
import OpenAI from "openai";
import { ContentFilterFinishReasonError, LengthFinishReasonError } from "openai/error";
import { zodTextFormat } from "openai/helpers/zod";
import type { Response, ResponseCreateParamsNonStreaming } from "openai/resources/responses/responses";
import { checkPrice, estimateCostUsd, priceFor, type ModelPrice } from "./pricing";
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

export const DEFAULT_OPENAI_MODEL = "gpt-5.5";
const DEFAULT_MAX_TOKENS = 16_000;
const MAX_RETRIES = 2;

/** Reasoning models take `reasoning.effort`; others reject it. */
function supportsReasoningEffort(model: string): boolean {
  return /^(gpt-5|o\d)/.test(model);
}

export type OpenAIProviderOptions = { apiKey: string; model?: string; priceOverride?: ModelPrice | null; baseURL?: string };

export function createOpenAIProvider(options: OpenAIProviderOptions): AIProvider {
  const client = new OpenAI({ apiKey: options.apiKey, baseURL: options.baseURL, maxRetries: MAX_RETRIES });
  const model = options.model ?? DEFAULT_OPENAI_MODEL;
  const priceOverride = options.priceOverride ?? null;

  function baseParams(input: Pick<GenerateTextInput, "system" | "messages" | "maxTokens" | "effort">): ResponseCreateParamsNonStreaming {
    const params: ResponseCreateParamsNonStreaming = {
      model,
      instructions: input.system,
      input: input.messages.map((m) => ({ role: m.role, content: m.content })),
      max_output_tokens: input.maxTokens ?? DEFAULT_MAX_TOKENS,
      // Brand data is not kept on OpenAI's side beyond the call.
      store: false,
    };
    if (input.effort && supportsReasoningEffort(model)) params.reasoning = { effort: input.effort };
    return params;
  }

  return {
    id: "openai",
    model,

    async generateText(input: GenerateTextInput): Promise<GenerateTextResult> {
      const response = await call(() => client.responses.create(baseParams(input), requestOptions(input)), input.signal);
      const usage = usageOf(response);
      const stopReason = stopReasonOf(response);
      if (stopReason === "refusal") throw new AIProviderError("refusal", "The model declined this request.", { usage, model: response.model });
      return { text: response.output_text, usage, model: response.model, stopReason };
    },

    async generateObject<T>(input: GenerateObjectInput<T>): Promise<GenerateObjectResult<T>> {
      const response = await call(
        () => client.responses.parse({ ...baseParams(input), text: { format: zodTextFormat(input.schema, input.schemaName) } }, requestOptions(input)),
        input.signal,
      );
      const usage = usageOf(response);
      const stopReason = stopReasonOf(response);
      if (stopReason === "refusal") throw new AIProviderError("refusal", "The model declined this request.", { usage, model: response.model });
      if (stopReason === "max_tokens") throw new AIProviderError("truncated", "The model ran out of output tokens before finishing.", { usage, model: response.model });
      const parsed = response.output_parsed as T | null;
      if (parsed === null || parsed === undefined) {
        throw new AIProviderError("invalid_output", "The model's answer did not match the expected shape.", { usage, model: response.model });
      }
      return { object: parsed, usage, model: response.model };
    },

    estimateCostUsd(usage: AIUsage, servedModel: string): number | null {
      return estimateCostUsd(usage, priceFor(servedModel, priceOverride));
    },

    checkPrice(forModel?: string) {
      return checkPrice(forModel ?? model, priceOverride);
    },
  };
}

function requestOptions(input: { timeoutMs?: number; signal?: AbortSignal }) {
  return { timeout: input.timeoutMs, signal: input.signal, maxRetries: MAX_RETRIES };
}

function usageOf(response: Response): AIUsage {
  return { inputTokens: response.usage?.input_tokens ?? 0, outputTokens: response.usage?.output_tokens ?? 0 };
}

function stopReasonOf(response: Response): AIStopReason {
  const refused = response.output.some((item) => item.type === "message" && item.content.some((c) => c.type === "refusal"));
  if (refused || response.incomplete_details?.reason === "content_filter") return "refusal";
  if (response.incomplete_details?.reason === "max_output_tokens") return "max_tokens";
  return response.status === "completed" ? "end" : "other";
}

async function call<R>(fn: () => Promise<R>, signal?: AbortSignal): Promise<R> {
  try {
    return await fn();
  } catch (error) {
    throw mapError(error, signal);
  }
}

function mapError(error: unknown, signal?: AbortSignal): AIProviderError {
  if (error instanceof AIProviderError) return error;
  if (error instanceof OpenAI.APIUserAbortError) {
    if (signal?.reason instanceof AIProviderError) return signal.reason;
    return new AIProviderError("timeout", "The OpenAI call was stopped at its deadline.", { retryable: true, cause: error });
  }
  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    return new AIProviderError("timeout", "The OpenAI API did not answer in time.", { retryable: true, cause: error });
  }
  if (error instanceof OpenAI.AuthenticationError || error instanceof OpenAI.PermissionDeniedError) {
    return new AIProviderError("auth", "The OpenAI API key was rejected.", { cause: error });
  }
  if (error instanceof OpenAI.RateLimitError) return new AIProviderError("rate_limit", "OpenAI rate limit reached.", { retryable: true, cause: error });
  if (error instanceof OpenAI.BadRequestError || error instanceof OpenAI.NotFoundError || error instanceof OpenAI.UnprocessableEntityError) {
    return new AIProviderError("bad_request", "The OpenAI API rejected the request.", { cause: error });
  }
  if (error instanceof OpenAI.InternalServerError) return new AIProviderError("unavailable", "The OpenAI API is temporarily unavailable.", { retryable: true, cause: error });
  if (error instanceof OpenAI.APIConnectionError) return new AIProviderError("connection", "Could not reach the OpenAI API.", { retryable: true, cause: error });
  if (error instanceof OpenAI.APIError) {
    const retryable = typeof error.status === "number" && error.status >= 500;
    return new AIProviderError(retryable ? "unavailable" : "unknown", `OpenAI API error${error.status ? ` ${error.status}` : ""}.`, { retryable, cause: error });
  }
  if (error instanceof LengthFinishReasonError) return new AIProviderError("truncated", "The model ran out of output tokens before finishing.", { cause: error });
  if (error instanceof ContentFilterFinishReasonError) return new AIProviderError("refusal", "The model declined this request.", { cause: error });
  if (error instanceof OpenAI.OpenAIError) return new AIProviderError("invalid_output", "The model's answer could not be read.", { cause: error });
  return new AIProviderError("unknown", "Unexpected error while calling OpenAI.", { cause: error });
}
