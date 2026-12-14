import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { botOutputSchema, readFileResult, resultSchemaFor } from "@/lib/bots/documents/result";
import { isBusinessBotId } from "@/lib/bots/ids";

/**
 * Results the bot engine really sends (written by its own tests with SANDY_DUMP_RESULTS, the
 * engine repo's tests/test_outputs.py): every one must pass the site's check, or the site
 * would refuse it.
 */
const results = JSON.parse(readFileSync(join(__dirname, "fixtures", "engine-results.json"), "utf8")) as { bot: string; result: unknown }[];

test("every result the engine sends fits the site's shape", () => {
  expect(results.length).toBeGreaterThan(5);
  for (const r of results) {
    if (!isBusinessBotId(r.bot)) throw new Error(r.bot);
    const parsed = resultSchemaFor(r.bot).safeParse(r.result);
    expect(parsed.success, `${r.bot}: ${JSON.stringify(parsed.error?.issues?.[0])}`).toBe(true);
  }
  const bots = new Set(results.filter((r) => (r.result as { output?: unknown })?.output).map((r) => r.bot));
  for (const b of ["collections", "reports", "products", "quotes", "grants"]) expect(bots.has(b)).toBe(true);
});

test("an output is refused when its table rows don't match the columns, or a phone isn't digits", () => {
  const base = { title: "x", table: { columns: ["a", "b"], rows: [["1", "2"]] } };
  expect(botOutputSchema.safeParse(base).success).toBe(true);
  expect(botOutputSchema.safeParse({ ...base, table: { columns: ["a", "b"], rows: [["1"]] } }).success).toBe(false);
  expect(botOutputSchema.safeParse({ title: "x", drafts: [{ title: "t", body: "b", phone: "+90 532" }] }).success).toBe(false);
  expect(botOutputSchema.safeParse({ title: "x", extra: 1 }).success).toBe(false);
  // A broken output never reaches the page: the whole result reads as empty.
  expect(readFileResult({ summary: "s", output: { title: "" } })).toEqual({});
});
