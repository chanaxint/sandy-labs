/**
 * TEST DOUBLE: a deterministic AIProvider. Each `generateObject` call takes the next
 * scripted answer for its schema name ("route", "proposal"); an Error in the script is
 * thrown instead. Every call is kept for inspection. No network, no real model.
 */
import { AIProviderError, type AIProvider, type AIUsage, type GenerateObjectInput, type GenerateTextInput } from "@/lib/ai/types";

export type ScriptEntry = unknown | Error;

export class FakeProvider implements AIProvider {
  readonly id = "fake";
  readonly model = "fake-model";
  readonly calls: { kind: "text" | "object"; schemaName?: string; system: string; messages: GenerateTextInput["messages"]; effort?: string }[] = [];
  private script: Record<string, ScriptEntry[]>;
  /** USD per call; null = unknown price. */
  constructor(script: Record<string, ScriptEntry[]>, private readonly costPerCall: number | null = 0.01, readonly usagePerCall: AIUsage = { inputTokens: 1000, outputTokens: 200 }) {
    this.script = Object.fromEntries(Object.entries(script).map(([k, v]) => [k, [...v]]));
  }

  async generateText(input: GenerateTextInput) {
    this.calls.push({ kind: "text", system: input.system, messages: input.messages, effort: input.effort });
    const next = this.script.text?.shift();
    if (next instanceof Error) throw next;
    return { text: String(next ?? ""), usage: this.usagePerCall, model: this.model, stopReason: "end" as const };
  }

  async generateObject<T>(input: GenerateObjectInput<T>) {
    this.calls.push({ kind: "object", schemaName: input.schemaName, system: input.system, messages: input.messages, effort: input.effort });
    const queue = this.script[input.schemaName];
    if (!queue || queue.length === 0) throw new AIProviderError("unknown", `FakeProvider: nothing scripted for "${input.schemaName}"`);
    const next = queue.shift();
    if (next instanceof Error) throw next;
    // Validate like a real structured-output call would.
    return { object: input.schema.parse(next), usage: this.usagePerCall, model: this.model };
  }

  estimateCostUsd(): number | null {
    return this.costPerCall;
  }
}
