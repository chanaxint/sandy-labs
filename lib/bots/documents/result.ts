/**
 * What the bot engine says back about a file it took in for a bot other than the invoice
 * reader (a receivables list, a sales file, a product list, a document to learn from):
 * how many rows or pages it took, a one-line summary, and what it couldn't use. Checked
 * before it is stored, so the page shows nothing the engine didn't say. Pure.
 */
import { z } from "zod";
import type { BusinessBotId } from "@/lib/bots/ids";
import { invoiceResultSchema } from "@/lib/bots/invoices/result";

export const fileResultSchema = z
  .object({
    /** rows taken from a sheet */
    rows: z.number().int().min(0).max(10_000_000).optional(),
    /** pages taken from a document */
    pages: z.number().int().min(0).max(100_000).optional(),
    /** one line in the customer's language, e.g. "Receivables of 42 customers" */
    summary: z.string().trim().min(1).max(300).optional(),
    /** what it couldn't use, one short line each */
    warnings: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
  })
  .strict();
export type FileResult = z.infer<typeof fileResultSchema>;

export function readFileResult(json: unknown): FileResult {
  const parsed = fileResultSchema.safeParse(json);
  return parsed.success ? parsed.data : {};
}

/** The shape a read document's result must have, by bot. */
export const resultSchemaFor = (bot: BusinessBotId) => (bot === "invoices" ? invoiceResultSchema : fileResultSchema);
