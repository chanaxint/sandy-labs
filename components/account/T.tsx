"use client";

import { useSyncExternalStore } from "react";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";

/**
 * Copy in the visitor's language inside server components: the language lives in the
 * browser (lib/i18n/lang.tsx), so the server passes both and this picks one.
 */
export function T({ c }: { c: Localized }) {
  const { lang } = useLang();
  return <>{c[lang]}</>;
}

const noop = () => () => undefined;

/**
 * A date (and time, if asked) in the visitor's language. The server renders it in UTC
 * without the time; once hydrated it shows the visitor's own time zone (no mismatch).
 */
export function LDate({ iso, time = false }: { iso: string; time?: boolean }) {
  const { lang } = useLang();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const text = new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(hydrated ? (time ? { hour: "2-digit", minute: "2-digit" } : {}) : { timeZone: "UTC" }),
  }).format(new Date(iso));
  return <time dateTime={iso}>{text}</time>;
}

/** A number in the visitor's language (grouping, decimals; USD when `usd`). */
export function LNumber({ value, usd = false }: { value: number; usd?: boolean }) {
  const { lang } = useLang();
  const locale = lang === "tr" ? "tr-TR" : "en-US";
  const text = usd
    ? new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value)
    : new Intl.NumberFormat(locale).format(value);
  return <>{text}</>;
}
