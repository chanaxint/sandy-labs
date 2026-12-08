/**
 * The provider-agnostic surface the agents use. Claude (lib/ai/anthropic.ts), OpenAI
 * (lib/ai/openai.ts) or any other model API plugs in behind `AIProvider`; the agents
 * never import a vendor SDK themselves.
 */
import type { z } from "zod";
import type { PriceCheck } from "./pricing";

/** How hard the model should think: "low" for routing, "medium" for specialist work. */
export type AIEffort = "low" | "medium" | "high";

export type AIMessage = { role: "user" | "assistant"; content: string };

export type AIUsage = { inputTokens: number; outputTokens: number };

export type AIStopReason = "end" | "max_tokens" | "refusal" | "other";

/** Per-call deadline controls; the agents set both (lib/agents/team.ts). */
export type AICallControl = {
  /** Per-attempt HTTP timeout handed to the SDK (ms). */
  timeoutMs?: number;
  /** Aborts the call (and any SDK retry) when the call's or the turn's deadline passes. */
  signal?: AbortSignal;
};

export type GenerateTextInput = AICallControl & {
  /** Stable prefix (role, rules, brand context): sent first and marked for prompt caching. */
  system: string;
  messages: AIMessage[];
  maxTokens?: number;
  effort?: AIEffort;
};

export type GenerateTextResult = {
  text: string;
  usage: AIUsage;
  /** The model that actually answered (it can differ from the requested one after a fallback). */
  model: string;
  stopReason: AIStopReason;
};

export type GenerateObjectInput<T> = AICallControl & {
  system: string;
  messages: AIMessage[];
  schema: z.ZodType<T>;
  /** A short identifier for the schema (some providers require one). */
  schemaName: string;
  maxTokens?: number;
  effort?: AIEffort;
};

export type GenerateObjectResult<T> = { object: T; usage: AIUsage; model: string };

export interface AIProvider {
  /** "anthropic", "openai", … (stored with each usage record). */
  readonly id: string;
  /** The model requested by default. */
  readonly model: string;
  generateText(input: GenerateTextInput): Promise<GenerateTextResult>;
  generateObject<T>(input: GenerateObjectInput<T>): Promise<GenerateObjectResult<T>>;
  /**
   * Estimated cost in USD of one call, or null when the model's price is unknown
   * (then the workspace's token caps are the only limit; see lib/ai/pricing.ts).
   */
  estimateCostUsd(usage: AIUsage, model: string): number | null;
  /**
   * Whether calls to `model` (default: `this.model`) may run, and at which price. An
   * unverified or unknown price blocks calls unless the owner confirmed one (pricing.ts).
   */
  checkPrice(model?: string): PriceCheck;
}

export type AIErrorKind =
  | "auth"
  | "rate_limit"
  | "unavailable"
  | "bad_request"
  | "connection"
  | "refusal"
  | "truncated"
  | "invalid_output"
  | "timeout"
  | "unknown";

/**
 * Every provider failure surfaces as this one class, so the agents can answer honestly
 * without knowing the vendor. `usage` is set when tokens were spent before the failure
 * (a refusal, a truncated answer), so the cost is still recorded.
 */
export class AIProviderError extends Error {
  readonly kind: AIErrorKind;
  readonly retryable: boolean;
  readonly usage: AIUsage | null;
  readonly model: string | null;

  constructor(kind: AIErrorKind, message: string, opts: { retryable?: boolean; usage?: AIUsage | null; model?: string | null; cause?: unknown } = {}) {
    super(message, opts.cause === undefined ? undefined : { cause: opts.cause });
    this.name = "AIProviderError";
    this.kind = kind;
    this.retryable = opts.retryable ?? false;
    this.usage = opts.usage ?? null;
    this.model = opts.model ?? null;
  }
}
