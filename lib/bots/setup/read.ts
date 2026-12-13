/** Reading answers for a bot's `toSettings`: trimmed text, lists without empty rows. */
import { sectorOptions } from "@/lib/bots/setup/shared";
import type { Answers, PriceRow } from "@/lib/bots/setup/types";

export const str = (a: Answers, k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "");
export const list = (a: Answers, k: string) => (Array.isArray(a[k]) ? (a[k] as string[]).map((s) => String(s).trim()).filter(Boolean) : []);
export const num = (a: Answers, k: string, fallback: number) => (typeof a[k] === "number" ? (a[k] as number) : fallback);
export const rows = (a: Answers, k: string) => ((Array.isArray(a[k]) ? a[k] : []) as PriceRow[]).filter((r) => r && r.name?.trim());
/** The business's sector in Turkish words (an own answer stays as written). */
export const sectorTr = (a: Answers) => {
  const s = str(a, "sector");
  return sectorOptions.find((o) => o.id === s)?.label.tr ?? s;
};
