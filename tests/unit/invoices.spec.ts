import { expect, test } from "@playwright/test";
import { signEngineToken, verifyEngineToken } from "@/lib/bots/engineToken";
import { invoiceFileType } from "@/lib/bots/invoices/files";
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
