import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { aggregate, type MappedFile } from "../../lib/bots/orders/aggregate";
import { guessMapping, headerRow, isPersonal, missingFields, type FileKind } from "../../lib/bots/orders/columns";
import { orderResultSchema } from "../../lib/bots/orders/result";
import { readCsv, toDay, toNumber } from "../../lib/bots/orders/sheet";
import { readXlsx, writeXlsx } from "../../lib/bots/orders/xlsx";

/**
 * The order desk (beta): the made-up wholesaler's four files (written by the engine's tests,
 * engine/bots/orders/sample.py) read and summed here exactly as the engine's own aggregator
 * does, and the engine's answer for them fits the page's schema.
 */
const dir = join(__dirname, "fixtures", "orders");
const file = (name: string) => new Uint8Array(readFileSync(join(dir, name)));

function mapped(kind: FileKind): MappedFile {
  const rows = readCsv(file(`${kind}.csv`));
  const header = headerRow(rows, kind);
  const mapping = guessMapping(rows[header], kind);
  expect(missingFields(kind, mapping), kind).toEqual([]);
  return { rows, header, mapping };
}

test("the columns are found, and the ones about people are never mapped", () => {
  const sales = mapped("sales");
  const head = sales.rows[sales.header].map(String);
  expect(head[sales.mapping.date!]).toBe("Tarih");
  expect(head[sales.mapping.code!]).toBe("Stok Kodu");
  expect(head[sales.mapping.qty!]).toBe("Miktar");
  expect(head[sales.mapping.amount!]).toBe("Tutar");
  expect(Object.values(sales.mapping).map((i) => head[i])).not.toContain("Cari Adı");
  expect(isPersonal("Cari Adı") && isPersonal("Telefon") && isPersonal("Cep Telefonu") && isPersonal("E-posta")).toBe(true);
  expect(isPersonal("Stok Adı") || isPersonal("Tutar") || isPersonal("Teslim Tarihi")).toBe(false);
  // Logo / Mikro / Netsis style names.
  expect(guessMapping(["Fiş Tarihi", "Malzeme Kodu", "Malzeme Açıklaması", "Miktar", "Net Tutar", "Cari Ünvanı"], "sales")).toEqual({ date: 0, code: 1, name: 2, qty: 3, amount: 4 });
  expect(guessMapping(["Stok Kodu", "Stok Adı", "Mevcut", "Son Alış Fiyatı"], "stock")).toEqual({ code: 0, name: 1, on_hand: 2, unit_cost: 3 });
});

test("the browser's data file is the engine's, to the last unit", () => {
  const ours = aggregate({ sales: mapped("sales"), stock: mapped("stock"), incoming: mapped("incoming"), products: mapped("products") }, "2026-12-15");
  const theirs = JSON.parse(readFileSync(join(dir, "input.json"), "utf8"));
  expect(ours.sales).toEqual(theirs.sales);
  const { skipped_rows, ...info } = ours.sales_info;
  expect(skipped_rows).toBe(0);
  expect(info).toEqual(theirs.sales_info);
  expect(ours.stock).toEqual(theirs.stock);
  expect(ours.incoming).toEqual(theirs.incoming);
  expect(ours.products).toEqual(theirs.products);
  const blob = JSON.stringify(ours);
  expect(blob).not.toContain("Yıldız Market");
  expect(blob).not.toContain("0532");
});

test("the engine's answer fits the page", () => {
  const result = JSON.parse(readFileSync(join(dir, "result.json"), "utf8"));
  const parsed = orderResultSchema.safeParse(result);
  expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
  const rows = new Map(parsed.data!.orders.rows.map((r) => [r.code, r]));
  expect(rows.get("ESKI-01")?.flags).toEqual(["dead"]);
  expect(rows.get("YENI-01")?.method).toBe("too_little");
  // A row a page could be fooled by: refused.
  expect(orderResultSchema.safeParse({ ...result, orders: { ...result.orders, rows: [{ ...result.orders.rows[0], order: -5 }] } }).success).toBe(false);
});

test("numbers and dates the Turkish way", () => {
  expect(toNumber("1.234,56")).toBe(1234.56);
  expect(toNumber("1,234.56")).toBe(1234.56);
  expect(toNumber("22.000")).toBe(22000);
  expect(toNumber("-6750,00")).toBe(-6750);
  expect(toNumber("₺ 400")).toBe(400);
  expect(toNumber("")).toBeNull();
  expect(toDay("05.03.2026")).toBe("2026-03-05");
  expect(toDay("2026-03-05")).toBe("2026-03-05");
  expect(toDay(46086)).toBe("2026-03-05");
  expect(toDay(new Date(Date.UTC(2026, 2, 5)))).toBe("2026-03-05");
  expect(toDay("31.02.2026")).toBeNull();
});

test("an .xlsx written here reads back the same, formulas kept as text", () => {
  const rows = [["Kod", "Ad", "Miktar"], ["UN-50", "Un 50 kg & <şeker>", 230], ["X", "=HYPERLINK(\"x\")", 1.5]];
  const back = readXlsx(writeXlsx([{ name: "Öneri", rows, widths: [12, 30, 10] }]));
  expect(back).toEqual(rows);
});

test("a CSV with commas, quotes and Windows Turkish", () => {
  const text = 'Stok Kodu,Stok Adı,Mevcut\r\n"A,1","Çay ""ince""",5\r\n';
  const cp1254 = new Uint8Array([...text].map((ch) => ({ ı: 0xfd, Ç: 0xc7 })[ch as "ı" | "Ç"] ?? ch.charCodeAt(0)));
  expect(readCsv(cp1254)).toEqual([["Stok Kodu", "Stok Adı", "Mevcut"], ["A,1", 'Çay "ince"', "5"]]);
});
