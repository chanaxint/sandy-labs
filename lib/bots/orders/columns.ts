/**
 * The order desk's four files and their columns: what each must hold, the names Logo, Mikro,
 * Netsis and Excel users give them (matched without case or Turkish letters), and the columns
 * about people (customers, phone numbers, addresses) that are never read. Pure.
 */
import type { Localized } from "@/lib/i18n/types";
import { norm, type Cell } from "./sheet";

export type FileKind = "sales" | "stock" | "incoming" | "products";
export type Field =
  | "date"
  | "code"
  | "name"
  | "qty"
  | "unit_price"
  | "amount"
  | "on_hand"
  | "unit_cost"
  | "arrives"
  | "lead_days"
  | "moq"
  | "pack";

export type FieldDef = { id: Field; label: Localized; required?: boolean; synonyms: string[] };

const code: FieldDef = {
  id: "code",
  label: { en: "Product code", tr: "Ürün kodu" },
  required: true,
  synonyms: ["stok kodu", "urun kodu", "malzeme kodu", "mal kodu", "stok kod", "kod", "urun kod", "sku", "item code", "product code", "barkod"],
};
const name: FieldDef = {
  id: "name",
  label: { en: "Product name", tr: "Ürün adı" },
  synonyms: ["stok adi", "urun adi", "malzeme adi", "malzeme aciklamasi", "stok ismi", "stok aciklamasi", "mal adi", "aciklama", "urun", "product", "item"],
};
const cost: FieldDef = {
  id: "unit_cost",
  label: { en: "Unit cost", tr: "Birim maliyet" },
  synonyms: ["birim maliyet", "maliyet", "alis fiyati", "son alis fiyati", "ortalama maliyet", "birim alis", "cost", "unit cost"],
};

export const fileFields: Record<FileKind, FieldDef[]> = {
  sales: [
    { id: "date", label: { en: "Date", tr: "Tarih" }, required: true, synonyms: ["tarih", "fis tarihi", "fatura tarihi", "islem tarihi", "belge tarihi", "evrak tarihi", "satis tarihi", "date"] },
    code,
    name,
    { id: "qty", label: { en: "Quantity", tr: "Miktar" }, required: true, synonyms: ["miktar", "adet", "satis miktari", "miktar 1", "cikis miktari", "quantity", "qty"] },
    { id: "unit_price", label: { en: "Unit price", tr: "Birim fiyat" }, synonyms: ["birim fiyat", "birim fiyati", "fiyat", "satis fiyati", "unit price", "price"] },
    { id: "amount", label: { en: "Amount", tr: "Tutar" }, synonyms: ["tutar", "net tutar", "satir tutari", "toplam tutar", "toplam", "kdv haric tutar", "genel toplam", "amount", "total"] },
  ],
  stock: [
    code,
    name,
    { id: "on_hand", label: { en: "In stock", tr: "Eldeki miktar" }, required: true, synonyms: ["mevcut", "stok miktari", "eldeki", "eldeki miktar", "kalan", "kalan miktar", "envanter", "bakiye", "depo miktari", "fiili stok", "miktar", "on hand"] },
    cost,
  ],
  incoming: [
    code,
    { id: "qty", label: { en: "Quantity ordered", tr: "Sipariş miktarı" }, required: true, synonyms: ["miktar", "siparis miktari", "bekleyen miktar", "kalan miktar", "adet", "quantity"] },
    { id: "arrives", label: { en: "Expected arrival", tr: "Beklenen geliş" }, synonyms: ["tahmini gelis", "gelis tarihi", "teslim tarihi", "termin", "termin tarihi", "beklenen tarih", "arrival"] },
  ],
  products: [
    code,
    { id: "lead_days", label: { en: "Lead time (days)", tr: "Tedarik süresi (gün)" }, synonyms: ["tedarik suresi", "tedarik suresi gun", "teslim suresi", "termin suresi", "tedarik gun", "lead time"] },
    { id: "moq", label: { en: "Minimum order", tr: "Minimum sipariş" }, synonyms: ["min siparis", "minimum siparis", "en az siparis", "min siparis miktari", "moq"] },
    { id: "pack", label: { en: "Units in a case", tr: "Koli içi adet" }, synonyms: ["koli ici", "koli ici adet", "koli adedi", "koli kati", "ambalaj", "paket ici", "pack"] },
    cost,
  ],
};

/** Columns about people: never read, never sent (named in the result as dropped). */
const personal = [
  "cari", "cari adi", "cari unvan", "cari unvani", "cari kodu", "cari hesap", "musteri", "musteri adi", "musteri kodu", "unvan", "ad soyad", "adi soyadi",
  "telefon", "tel", "gsm", "cep", "cep telefonu", "e posta", "eposta", "email", "mail", "adres", "tc", "tckn", "tc kimlik", "vergi no", "vergi numarasi", "vkn", "plasiyer", "satis temsilcisi",
];

export function isPersonal(header: string): boolean {
  const h = norm(header);
  return personal.some((p) => h === p || h.startsWith(`${p} `) || h.endsWith(` ${p}`));
}

/** The header row: the first of the first 20 rows naming two of the file's fields. */
export function headerRow(rows: Cell[][], kind: FileKind): number {
  const all = fileFields[kind].flatMap((f) => f.synonyms);
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const hits = rows[i].filter((c) => all.includes(norm(c))).length;
    if (hits >= 2) return i;
  }
  return 0;
}

export type Mapping = Partial<Record<Field, number>>;

/** The best column for each field: an exact name first, then one that contains it; never a personal column. */
export function guessMapping(header: Cell[], kind: FileKind): Mapping {
  const heads = header.map((h) => norm(h));
  const taken = new Set<number>();
  const out: Mapping = {};
  for (const pass of ["exact", "contains"] as const) {
    for (const f of fileFields[kind]) {
      if (out[f.id] !== undefined) continue;
      for (const syn of f.synonyms) {
        const i = heads.findIndex((h, j) => !taken.has(j) && h && !isPersonal(String(header[j] ?? "")) && (pass === "exact" ? h === syn : h.includes(syn) && syn.length >= 4));
        if (i >= 0) {
          out[f.id] = i;
          taken.add(i);
          break;
        }
      }
    }
  }
  return out;
}

/** What is still missing before the file can be used (a code may be stood in for by the name). */
export function missingFields(kind: FileKind, m: Mapping): Field[] {
  return fileFields[kind]
    .filter((f) => f.required && m[f.id] === undefined)
    .filter((f) => !(f.id === "code" && m.name !== undefined))
    .map((f) => f.id);
}
