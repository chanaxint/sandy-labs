/**
 * What the bot engine says back about a file it took in for a bot other than the invoice
 * reader (a receivables list, a sales file, a product list, a document to learn from):
 * how many rows or pages it took, a one-line summary, and what it couldn't use. Checked
 * before it is stored, so the page shows nothing the engine didn't say. Pure.
 */
import { z } from "zod";
import type { BusinessBotId } from "@/lib/bots/ids";
import { invoiceResultSchema } from "@/lib/bots/invoices/result";
import { orderResultSchema } from "@/lib/bots/orders/result";

const line = (max: number) => z.string().trim().min(1).max(max);

/**
 * What the bot made from the file (the engine's work, never the site's): key figures, a
 * table (the CSV download), drafts to copy or send (reminders, product copy, a quote), and
 * notes. Every field is the engine's own words, checked for shape and size only.
 */
export const botOutputSchema = z
  .object({
    title: line(120),
    figures: z.array(z.object({ label: line(60), value: line(80) }).strict()).max(12).optional(),
    table: z
      .object({
        columns: z.array(line(60)).min(1).max(12),
        rows: z.array(z.array(z.string().max(300)).max(12)).max(500),
      })
      .strict()
      .refine((t) => t.rows.every((r) => r.length === t.columns.length), "row width")
      .optional(),
    drafts: z
      .array(
        z
          .object({
            title: line(160),
            /** up to a whole web page (the website maker's index.html) */
            body: line(60_000),
            /** digits only, with the country code, for a WhatsApp link */
            phone: z.string().regex(/^\d{10,15}$/).optional(),
            email: z.email().max(200).optional(),
            /** offered as a file to download, e.g. "index.html" (the engine's FILE_NAME) */
            file: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}\.(html|txt|csv)$/).optional(),
          })
          .strict(),
      )
      .max(300)
      .optional(),
    notes: z.array(line(400)).max(20).optional(),
  })
  .strict();
export type BotOutput = z.infer<typeof botOutputSchema>;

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
    output: botOutputSchema.optional(),
  })
  .strict();
export type FileResult = z.infer<typeof fileResultSchema>;

export function readFileResult(json: unknown): FileResult {
  const parsed = fileResultSchema.safeParse(json);
  return parsed.success ? parsed.data : {};
}

/** The shape a read document's result must have, by bot. */
export const resultSchemaFor = (bot: BusinessBotId) => (bot === "invoices" ? invoiceResultSchema : bot === "orders" ? orderResultSchema : fileResultSchema);
