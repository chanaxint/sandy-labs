/**
 * The order desk's files read in the browser: .xlsx (lib/bots/orders/xlsx.ts) or CSV in any of
 * the Turkish encodings, and Turkish numbers and dates read the way accounting programs write
 * them (the engine's engine/bots/sheet.py does the same for the other bots). Pure.
 */
import { readXlsx, SheetError, type Cell } from "./xlsx";

export { SheetError, type Cell };

/** A header compared without case, Turkish letters or punctuation ("Stok Adı" → "stok adi"). */
export function norm(s: unknown): string {
  return String(s ?? "")
    .replace(/[İI]/g, "i")
    .replace(/ı/g, "i")
    .replace(/[Ğğ]/g, "g")
    .replace(/[Üü]/g, "u")
    .replace(/[Şş]/g, "s")
    .replace(/[Öö]/g, "o")
    .replace(/[Çç]/g, "c")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function decodeText(data: Uint8Array): string {
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(data).replace(/^﻿/, "");
  // Not UTF-8 (replacement marks): Windows Turkish, what older programs export.
  if (!utf8.includes("�")) return utf8;
  return new TextDecoder("windows-1254").decode(data);
}

/** CSV rows: the delimiter guessed from the first lines (; , or tab), quotes understood. */
export function readCsv(data: Uint8Array, maxRows = 500_000): Cell[][] {
  const text = decodeText(data);
  const sample = text.slice(0, 5000);
  const delims = [";", ",", "\t"] as const;
  const delim = delims.map((d) => [d, sample.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: Cell[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const push = () => {
    row.push(cell);
    cell = "";
  };
  const end = () => {
    push();
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    row = [];
    if (rows.length > maxRows) throw new SheetError("too_many_rows");
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delim) push();
    else if (ch === "\n") end();
    else if (ch !== "\r") cell += ch;
  }
  if (cell !== "" || row.length) end();
  return rows;
}

/** A file's rows by its kind (.xlsx or .csv; .xls is asked to be saved as .xlsx). */
export function readSheet(name: string, data: Uint8Array): Cell[][] {
  const ext = name.split(".").pop()?.toLowerCase();
  if (ext === "xlsx" || ext === "xlsm") return readXlsx(data);
  if (ext === "csv" || ext === "txt") return readCsv(data);
  if (ext === "xls") throw new SheetError("old_xls");
  throw new SheetError("not_sheet");
}

/** "1.234,56" · "1,234.56" · "1234,5" · "22.000" · "₺ 400" · 3 → a number. */
export function toNumber(x: Cell): number | null {
  if (x === null || typeof x === "boolean" || x instanceof Date) return null;
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  let t = x.replace(/[^\d,.-]/g, "");
  if (!t || /^[-.,]+$/.test(t)) return null;
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (t.includes(",")) t = (t.match(/,/g) ?? []).length === 1 ? t.replace(",", ".") : t.replace(/,/g, "");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : null;
};

/** A date as YYYY-MM-DD: a real date, an Excel serial, or 31.12.2026 / 31/12/2026 / 2026-12-31. */
export function toDay(x: Cell): string | null {
  if (x === null || typeof x === "boolean") return null;
  if (x instanceof Date) return Number.isNaN(x.getTime()) ? null : iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate());
  if (typeof x === "number") {
    if (x > 20000 && x < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(x) * 86400000);
      return d.toISOString().slice(0, 10);
    }
    return null;
  }
  const t = x.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/.exec(t);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    return iso(y, Number(m[2]), Number(m[1]));
  }
  return null;
}

export function toText(x: Cell): string {
  if (x === null) return "";
  if (x instanceof Date) return toDay(x) ?? "";
  if (typeof x === "number") return Number.isInteger(x) ? String(x) : String(x);
  return String(x).trim();
}
