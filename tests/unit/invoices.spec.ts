import { expect, test } from "@playwright/test";
import { signEngineToken, verifyEngineToken } from "@/lib/bots/engineToken";
import { acceptFor, fileTypeFor, invoiceFileType, looksLike, takesFiles } from "@/lib/bots/documents/files";
import { fileResultSchema, readFileResult, resultSchemaFor } from "@/lib/bots/documents/result";
import { invoiceResultSchema, invoicesCsv, readInvoiceResult } from "@/lib/bots/invoices/result";

test("the invoices desk takes PDFs, photos and e-Fatura XML, by type and extension together", () => {
  expect(invoiceFileType("a.pdf", "application/pdf")).toBe("application/pdf");
  expect(invoiceFileType("IMG_1.JPG", "image/jpeg")).toBe("image/jpeg");
  expect(invoiceFileType("e.xml", "")).toBe("application/xml");
  expect(invoiceFileType("photo.heic", "application/octet-stream")).toBe("image/heic");
  expect(invoiceFileType("a.exe", "application/pdf")).toBeNull();
  expect(invoiceFileType("a.pdf", "text/html")).toBeNull();
  expect(invoiceFileType("notes.docx", "")).toBeNull();
});

test("an engine result is kept only in the invoice's shape", () => {
  expect(invoiceResultSchema.safeParse({ total: 1200, date: "2026-10-04", issues: ["vat_mismatch"] }).success).toBe(true);
  expect(invoiceResultSchema.safeParse({ total: "1200" }).success).toBe(false);
  expect(invoiceResultSchema.safeParse({ date: "04.10.2026" }).success).toBe(false);
  expect(invoiceResultSchema.safeParse({ issues: ["made_up"] }).success).toBe(false);
  expect(readInvoiceResult("broken")).toEqual({});
});

test("the Excel export: Turkish Excel's separators, only real figures, no formulas", () => {
  const csv = invoicesCsv(
    [
      { fileName: "a.pdf", result: { supplier: "Deniz; Kırtasiye", number: "=HYPERLINK(1)", date: "2026-10-04", currency: "TRY", net: 1000, vatRate: 20, vat: 200, total: 1200, issues: ["vat_mismatch"] } },
      { fileName: "b.pdf", result: {} },
    ],
    "tr",
  );
  expect(csv.startsWith("﻿Dosya;Tedarikçi;")).toBe(true);
  const [, first, second] = csv.trim().split("\r\n");
  expect(first).toBe(`a.pdf;"Deniz; Kırtasiye";;'=HYPERLINK(1);2026-10-04;TRY;1000,00;20;200,00;1200,00;KDV hesabı tutmuyor`);
  expect(second).toBe("b.pdf;;;;;;;;;;");
});

test("the engine's result call names its document; another document's token is refused by the route's check", () => {
  const secret = "x".repeat(40);
  const token = signEngineToken({ ws: "w", bot: "invoices", install: "i", rev: 1, act: "result", doc: "d1" }, secret);
  const claims = verifyEngineToken(token, secret);
  expect(claims?.act).toBe("result");
  expect(claims?.doc).toBe("d1");
});

test("each bot takes its own kinds of file; the assistant takes none", () => {
  const xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  expect(fileTypeFor("collections", "cari.xlsx", xlsx)).toBe(xlsx);
  // Windows reports a .csv as an Excel file.
  expect(fileTypeFor("reports", "satis.csv", "application/vnd.ms-excel")).toBe("text/csv");
  expect(fileTypeFor("products", "urunler.pdf", "application/pdf")).toBeNull();
  expect(fileTypeFor("knowledge", "el-kitabi.docx", "")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  expect(fileTypeFor("quotes", "logo.png", "image/png")).toBe("image/png");
  expect(fileTypeFor("grants", "rehber.pdf", "text/html")).toBeNull();
  expect(fileTypeFor("assistant", "a.pdf", "application/pdf")).toBeNull();
  expect(fileTypeFor("knowledge", "noextension", "text/plain")).toBeNull();
  expect(takesFiles("assistant")).toBe(false);
  expect(acceptFor("collections")).toContain(".csv");
});

test("a renamed file is caught by its first bytes", () => {
  const bytes = (...b: number[]) => new Uint8Array(b);
  const text = (s: string) => new TextEncoder().encode(s);
  const xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  expect(looksLike(xlsx, bytes(0x50, 0x4b, 0x03, 0x04, 0))).toBe(true);
  expect(looksLike(xlsx, text("%PDF-1.7"))).toBe(false);
  expect(looksLike("application/vnd.ms-excel", bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1))).toBe(true);
  expect(looksLike("text/csv", text("Müşteri;Tutar;Vade\nDeniz;1200;2026-10-04"))).toBe(true);
  expect(looksLike("text/csv", bytes(0x50, 0x4b, 0x03, 0x04))).toBe(false);
  expect(looksLike("text/csv", bytes(0x41, 0, 0x42))).toBe(false);
  expect(looksLike("application/pdf", text("%PDF-1.4"))).toBe(true);
  expect(looksLike("image/png", bytes(0x89, 0x50, 0x4e, 0x47))).toBe(true);
  expect(looksLike("application/x-msdownload", text("MZ"))).toBe(false);
});

test("a file's result is kept only in its shape; invoices keep theirs", () => {
  expect(fileResultSchema.safeParse({ rows: 42, summary: "Receivables of 42 customers", warnings: ["Row 7 has no due date"] }).success).toBe(true);
  expect(fileResultSchema.safeParse({ rows: -1 }).success).toBe(false);
  expect(fileResultSchema.safeParse({ total: 1200 }).success).toBe(false);
  expect(readFileResult({ rows: "many" })).toEqual({});
  expect(resultSchemaFor("invoices").safeParse({ total: 1200 }).success).toBe(true);
  expect(resultSchemaFor("collections").safeParse({ total: 1200 }).success).toBe(false);
});
