/**
 * The files each bot takes from the workspace (docs/business-bots-platform.md, "Connections"):
 * which extensions, the type each is stored as, and the first bytes it must start with, so a
 * renamed file of another kind is refused. Pure: the upload route, the desks and the unit tests.
 */
import type { BusinessBotId } from "@/lib/bots/ids";

type Kind = { type: string; reported: string[]; magic: "pdf" | "jpeg" | "png" | "webp" | "heic" | "xml" | "zip" | "ole" | "text" | "json" };

const xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Every extension a bot may take, with the types browsers report for it. */
const kinds: Record<string, Kind> = {
  pdf: { type: "application/pdf", reported: ["application/pdf"], magic: "pdf" },
  jpg: { type: "image/jpeg", reported: ["image/jpeg", "image/pjpeg"], magic: "jpeg" },
  jpeg: { type: "image/jpeg", reported: ["image/jpeg", "image/pjpeg"], magic: "jpeg" },
  png: { type: "image/png", reported: ["image/png"], magic: "png" },
  webp: { type: "image/webp", reported: ["image/webp"], magic: "webp" },
  heic: { type: "image/heic", reported: ["image/heic", "image/heif"], magic: "heic" },
  xml: { type: "application/xml", reported: ["application/xml", "text/xml"], magic: "xml" },
  xlsx: { type: xlsx, reported: [xlsx], magic: "zip" },
  xls: { type: "application/vnd.ms-excel", reported: ["application/vnd.ms-excel"], magic: "ole" },
  // Windows reports a .csv as an Excel file when Excel is installed.
  csv: { type: "text/csv", reported: ["text/csv", "application/csv", "text/plain", "application/vnd.ms-excel"], magic: "text" },
  docx: { type: docx, reported: [docx], magic: "zip" },
  doc: { type: "application/msword", reported: ["application/msword"], magic: "ole" },
  txt: { type: "text/plain", reported: ["text/plain"], magic: "text" },
  // The order desk's data file, made in the browser (lib/bots/orders/aggregate.ts).
  json: { type: "application/json", reported: ["application/json"], magic: "json" },
};

const sheets = ["xlsx", "xls", "csv"];
const photos = ["jpg", "jpeg", "png", "webp", "heic"];

/** What each bot takes. The customer assistant takes no files: it connects to the website. */
export const botFileExtensions: Record<BusinessBotId, string[]> = {
  assistant: [],
  invoices: ["pdf", ...photos, "xml"],
  collections: sheets,
  reports: sheets,
  products: sheets,
  knowledge: ["pdf", "docx", "doc", ...sheets, "txt"],
  // The price list, the logo, an earlier quote to follow.
  quotes: [...sheets, "pdf", "png", "jpg", "jpeg"],
  // Company documents, often scanned.
  grants: ["pdf", "docx", "doc", "xlsx", "xls", ...photos],
  // The brand bots: a typed brief (saved as .txt) or a document to work from.
  website: ["txt", "pdf", "docx"],
  emails: ["txt", "pdf", "docx", ...sheets],
  content: ["txt", "pdf", "docx"],
  creatives: ["txt", "pdf", "docx"],
  // Sums per product and month, made in the customer's browser from their own files.
  orders: ["json"],
};

export const takesFiles = (bot: BusinessBotId) => botFileExtensions[bot].length > 0;

/** The `accept` attribute for the bot's file picker. */
export function acceptFor(bot: BusinessBotId): string {
  const exts = botFileExtensions[bot];
  return [...exts.map((e) => `.${e}`), ...new Set(exts.map((e) => kinds[e].type))].join(",");
}

/** The type the file is stored as, if the bot takes it (the reported type must fit the extension). */
export function fileTypeFor(bot: BusinessBotId, name: string, reported: string): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (!name.includes(".") || !botFileExtensions[bot].includes(ext)) return null;
  const kind = kinds[ext];
  const type = reported.toLowerCase().split(";")[0].trim();
  // Browsers often send no type (or a generic one) for files they don't know.
  if (!type || type === "application/octet-stream" || kind.reported.includes(type)) return kind.type;
  return null;
}

/** The invoices desk's own check (kept for its callers). */
export const invoiceFileType = (name: string, reported: string) => fileTypeFor("invoices", name, reported);

const ascii = (head: Uint8Array, from: number, to: number) => String.fromCharCode(...head.slice(from, to));

/** Whether the file's first bytes (512 are enough) fit the type it claims. */
export function looksLike(type: string, head: Uint8Array): boolean {
  const kind = Object.values(kinds).find((k) => k.type === type);
  if (!kind || head.length === 0) return false;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(head.slice(0, 64)).replace(/^﻿/, "").trimStart();
  switch (kind.magic) {
    case "pdf":
      return text.startsWith("%PDF-");
    case "jpeg":
      return head[0] === 0xff && head[1] === 0xd8;
    case "png":
      return head[0] === 0x89 && ascii(head, 1, 4) === "PNG";
    case "webp":
      return ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 12) === "WEBP";
    case "heic":
      return ascii(head, 4, 8) === "ftyp";
    case "xml":
      return text.startsWith("<");
    case "zip":
      return head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
    case "ole":
      return [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((b, i) => head[i] === b);
    case "json":
      return text.startsWith("{");
    case "text": {
      // Plain text (any of the Turkish encodings): no zero bytes, and not another kind renamed.
      const start = head.slice(0, 512);
      if (start.includes(0)) return false;
      return !text.startsWith("%PDF-") && !(head[0] === 0x50 && head[1] === 0x4b) && !(head[0] === 0xd0 && head[1] === 0xcf);
    }
  }
}
