/**
 * Checks for the setup's typed answers (owner's brief: a phone number must be a number, not any
 * text). A question names its check (`check` on text and list questions); an empty optional
 * answer is never an error. The flow shows the message and stays on the question until it is
 * fixed (components/bots/SetupFlow.tsx).
 */
import type { Localized } from "@/lib/i18n/types";
import { wordy } from "@/lib/text/wordy";

export type Check = "phone" | "email" | "url" | "taxNo" | "iban" | "nace" | "place" | "prefix" | "price" | "address";

/** Phone and tax number fields take only what such a number can hold. */
export const allowed: Partial<Record<Check, RegExp>> = {
  phone: /[^0-9+()\-.\s]/g,
  taxNo: /[^0-9\s]/g,
  nace: /[^0-9.]/g,
  price: /[^0-9.,\s-]/g,
};

const digits = (s: string) => s.replace(/\D/g, "");

export { wordy };

/** A typed answer with no check of its own still has to say something. */
export const tooShort: Localized = { en: "Please write a real answer here.", tr: "Lütfen buraya gerçek bir cevap yazın." };

/** A Turkish IBAN: TR, 24 digits, and its check digits right (ISO 13616, mod 97). */
function ibanOk(raw: string): boolean {
  const s = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^TR\d{24}$/.test(s)) return false;
  const moved = s.slice(4) + s.slice(0, 4);
  const num = moved.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const ch of num) rest = (rest * 10 + Number(ch)) % 97;
  return rest === 1;
}

const tests: Record<Check, (s: string) => boolean> = {
  phone: (s) => /^\+?[0-9()\-.\s]+$/.test(s) && digits(s).length >= 10 && digits(s).length <= 13,
  email: (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s),
  url: (s) => /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(s),
  taxNo: (s) => /^[0-9\s]+$/.test(s) && [10, 11].includes(digits(s).length),
  iban: ibanOk,
  nace: (s) => /^\d{2}(\.\d{1,2}){0,2}$/.test(s),
  place: (s) => /^[\p{L}\s.'’-]+$/u.test(s),
  prefix: (s) => /^[A-Za-z0-9-]{1,8}$/.test(s),
  address: (s) => wordy(s, 8) && /\p{L}{2,}/u.test(s) && s.trim().split(/\s+/).length >= 2,
  price: (s) => /^\d[\d.,\s]*(-\s*\d[\d.,\s]*)?$/.test(s),
};

export const checkMessage: Record<Check, Localized> = {
  phone: { en: "Write a phone number in digits, e.g. 0216 000 00 00.", tr: "Telefon numarasını rakamla yazın, ör. 0216 000 00 00." },
  email: { en: "This doesn't look like an e-mail address (name@business.com).", tr: "Bu bir e-posta adresine benzemiyor (ad@isletme.com)." },
  url: { en: "Write the address of a website, e.g. yourbusiness.com.", tr: "Bir web sitesi adresi yazın, ör. isletmeniz.com." },
  taxNo: { en: "A tax number is 10 digits (11 for a sole trader's ID number).", tr: "Vergi numarası 10 haneli olmalı (şahıs şirketinde 11 haneli T.C. kimlik no)." },
  iban: { en: "This IBAN isn't right: TR followed by 24 digits.", tr: "Bu IBAN doğru değil: TR ve ardından 24 rakam olmalı." },
  nace: { en: "A NACE code looks like 96.02.02.", tr: "NACE kodu 96.02.02 gibi olmalı." },
  place: { en: "Write the place's name in letters.", tr: "Yerin adını harflerle yazın." },
  address: { en: "Write the full address: street, number, district and city.", tr: "Adresin tamamını yazın: cadde, numara, ilçe ve il." },
  price: { en: "Write the price in digits, e.g. 450 or 400-600.", tr: "Fiyatı rakamla yazın, ör. 450 veya 400-600." },
  prefix: { en: "Up to 8 letters or digits, no spaces (e.g. TKF).", tr: "Boşluksuz en fazla 8 harf veya rakam (ör. TKF)." },
};

/** The message for a typed value, or null when it is fine (an empty value is never checked). */
export function checkValue(check: Check | undefined, value: string): Localized | null {
  const s = value.trim();
  if (!check || !s) return null;
  return tests[check](s) ? null : checkMessage[check];
}

/** The keyboard a check wants on a phone. */
export function inputModeFor(check: Check | undefined): "tel" | "email" | "url" | "numeric" | "decimal" | undefined {
  if (check === "phone") return "tel";
  if (check === "email") return "email";
  if (check === "url") return "url";
  if (check === "taxNo") return "numeric";
  if (check === "nace" || check === "price") return "decimal";
  return undefined;
}

/** Drops what a field can never hold (letters in a phone number), as it is typed. */
export function clean(check: Check | undefined, value: string): string {
  const re = check ? allowed[check] : undefined;
  return re ? value.replace(re, "").replace(/^\s+/, "") : value;
}
