/**
 * TEST DOUBLE: a deterministic AIProvider. Each `generateObject` call takes the next
 * scripted answer for its schema name ("route", "proposal"); an Error in the script is
 * thrown instead, and `HANG` never answers (it only ends when the call's signal aborts).
 * Every call is kept for inspection. No network, no real model.
 */
import { checkPrice, type ModelPrice } from "@/lib/ai/pricing";
import { AIProviderError, type AIProvider, type AIUsage, type GenerateObjectInput, type GenerateTextInput } from "@/lib/ai/types";

export const HANG = Symbol("hang");
export type ScriptEntry = unknown | Error | typeof HANG;

export type FakeProviderOptions = {
  /** USD per call for settled usage; null = the served model can't be priced. */
  costPerCall?: number | null;
  usagePerCall?: AIUsage;
  /** The model's price for reservations. Default: a verified Opus-like price. null = unverified (blocked). */
  price?: ModelPrice | null;
  /** Owner-confirmed env price (used when `price` is null). */
  priceOverride?: ModelPrice | null;
};

export class FakeProvider implements AIProvider {
  readonly id = "fake";
  readonly model = "fake-model";
  readonly calls: {
    kind: "text" | "object";
    schemaName?: string;
    system: string;
    messages: GenerateTextInput["messages"];
    effort?: string;
    maxTokens?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
  }[] = [];
  private script: Record<string, ScriptEntry[]>;
  private readonly costPerCall: number | null;
  readonly usagePerCall: AIUsage;
  private readonly price: ModelPrice | null;
  private readonly priceOverride: ModelPrice | null;

  constructor(script: Record<string, ScriptEntry[]>, options: FakeProviderOptions = {}) {
    this.script = Object.fromEntries(Object.entries(script).map(([k, v]) => [k, [...v]]));
    this.costPerCall = options.costPerCall === undefined ? 0.01 : options.costPerCall;
    this.usagePerCall = options.usagePerCall ?? { inputTokens: 1000, outputTokens: 200 };
    this.price = options.price === undefined ? { inputPerM: 4, outputPerM: 20 } : options.price;
    this.priceOverride = options.priceOverride ?? null;
  }

  private async next(schemaName: string, signal?: AbortSignal): Promise<unknown> {
    const queue = this.script[schemaName];
    if (!queue || queue.length === 0) throw new AIProviderError("unknown", `FakeProvider: nothing scripted for "${schemaName}"`);
    const next = queue.shift();
    if (next === HANG) {
      return new Promise((_, reject) => signal?.addEventListener("abort", () => reject(signal.reason), { once: true }));
    }
    if (next instanceof Error) throw next;
    return next;
  }

  async generateText(input: GenerateTextInput) {
    this.calls.push({ kind: "text", system: input.system, messages: input.messages, effort: input.effort, maxTokens: input.maxTokens, timeoutMs: input.timeoutMs, signal: input.signal });
    const next = await this.next("text", input.signal);
    return { text: String(next ?? ""), usage: this.usagePerCall, model: this.model, stopReason: "end" as const };
  }

  async generateObject<T>(input: GenerateObjectInput<T>) {
    this.calls.push({
      kind: "object",
      schemaName: input.schemaName,
      system: input.system,
      messages: input.messages,
      effort: input.effort,
      maxTokens: input.maxTokens,
      timeoutMs: input.timeoutMs,
      signal: input.signal,
    });
    const next = await this.next(input.schemaName, input.signal);
    // Validate like a real structured-output call would.
    return { object: input.schema.parse(next), usage: this.usagePerCall, model: this.model };
  }

  estimateCostUsd(): number | null {
    return this.costPerCall;
  }

  checkPrice() {
    if (this.price) return { ok: true as const, price: this.price, basis: "verified" as const, source: "test" };
    // Behave like an unverified table entry: blocked unless the owner confirmed a price.
    return checkPrice("gpt-5.5", this.priceOverride);
  }
}
