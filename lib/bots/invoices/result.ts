/**
 * The invoice reader's result for one invoice, as the bot engine sends it back
 * (docs/business-bots-platform.md, "The invoices desk"). Checked here before it is stored:
 * anything not in this shape is refused, so the page never shows made-up fields.
 * Pure: used by the result route, the desk and the unit tests.
 */
import { z } from "zod";

const money = z.number().finite().min(-1e12).max(1e12);

/** What the reader noticed (shown to the customer in their language, never sent anywhere). */
export const invoiceIssueIds = ["duplicate_number", "vat_mismatch", "total_mismatch", "unreadable_part", "missing_tax_no", "future_date", "unknown_vat_rate"] as const;
export type InvoiceIssue = (typeof invoiceIssueIds)[number];

export const invoiceResultSchema = z.object({
  supplier: z.string().trim().max(200).optional(),
  taxNo: z.string().trim().max(20).optional(),
  number: z.string().trim().max(60).optional(),
  /** YYYY-MM-DD */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  net: money.optional(),
  vat: money.optional(),
  vatRate: z.number().min(0).max(100).optional(),
  total: money.optional(),
  issues: z.array(z.enum(invoiceIssueIds)).max(10).optional(),
});
export type InvoiceResult = z.infer<typeof invoiceResultSchema>;

/** A stored result read back (an older or broken one gives an empty result, not an error). */
export function readInvoiceResult(json: unknown): InvoiceResult {
  const parsed = invoiceResultSchema.safeParse(json);
  return parsed.success ? parsed.data : {};
}

export const invoiceIssueCopy: Record<InvoiceIssue, { en: string; tr: string }> = {
  duplicate_number: { en: "This invoice number was already read", tr: "Bu fatura numarası daha önce okundu" },
  vat_mismatch: { en: "The VAT doesn't add up", tr: "KDV hesabı tutmuyor" },
  total_mismatch: { en: "The total doesn't add up", tr: "Toplam tutmuyor" },
  unreadable_part: { en: "Part of it couldn't be read", tr: "Bir kısmı okunamadı" },
  missing_tax_no: { en: "No tax number on it", tr: "Üzerinde vergi numarası yok" },
  future_date: { en: "Dated in the future", tr: "Tarihi ileri bir gün" },
  unknown_vat_rate: { en: "A VAT rate you don't use", tr: "Kullanmadığınız bir KDV oranı" },
};

/** One CSV cell: quoted when needed, and never read by a spreadsheet as a formula. */
function cell(v: string | number | undefined): string {
  if (v === undefined) return "";
  let s = typeof v === "number" ? v.toFixed(2).replace(".", ",") : v;
  if (/^[=+\-@\t\r]/.test(s) && typeof v === "string") s = `'${s}`;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * The read invoices as a CSV that Excel in Turkish opens as it is: semicolons, decimal commas,
 * UTF-8 with its mark. Only invoices that were really read; one row each.
 */
export function invoicesCsv(rows: { fileName: string; result: InvoiceResult }[], lang: "en" | "tr"): string {
  const head =
    lang === "tr"
      ? ["Dosya", "Tedarikçi", "Vergi no", "Fatura no", "Tarih", "Para birimi", "Matrah", "KDV oranı", "KDV", "Toplam", "Notlar"]
      : ["File", "Supplier", "Tax no", "Invoice no", "Date", "Currency", "Net", "VAT rate", "VAT", "Total", "Notes"];
  const lines = rows.map(({ fileName, result: r }) =>
    [
      cell(fileName),
      cell(r.supplier),
      cell(r.taxNo),
      cell(r.number),
      cell(r.date),
      cell(r.currency),
      cell(r.net),
      r.vatRate === undefined ? "" : String(r.vatRate),
      cell(r.vat),
      cell(r.total),
      cell((r.issues ?? []).map((i) => invoiceIssueCopy[i][lang]).join(", ") || undefined),
    ].join(";"),
  );
  return `﻿${[head.join(";"), ...lines].join("\r\n")}\r\n`;
}
