/**
 * The billing details iyzico asks for when a subscription starts (its checkout form's
 * `customer`): name, surname, mobile, the Turkish identity number, the billing address.
 * Checked here, sent to iyzico, never stored by Sandy Labs. Pure.
 */
import { z } from "zod";

/** A Turkish identity number (T.C. kimlik no): 11 digits, its two check digits right. */
export function validTckn(value: string): boolean {
  if (!/^[1-9]\d{10}$/.test(value)) return false;
  const d = [...value].map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  const tenth = (((odd * 7 - even) % 10) + 10) % 10;
  const eleventh = d.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
  return d[9] === tenth && d[10] === eleventh;
}

/** A Turkish mobile number as iyzico wants it (+905xxxxxxxxx), or null. */
export function trMobile(value: string): string | null {
  const digits = value.replace(/\D/g, "").replace(/^0090/, "").replace(/^90(?=5\d{9}$)/, "").replace(/^0(?=5\d{9}$)/, "");
  return /^5\d{9}$/.test(digits) ? `+90${digits}` : null;
}

const words = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => (s.match(/\p{L}/gu) ?? []).length >= Math.min(min, 2));

export const billingDetailsSchema = z.object({
  name: words(2, 60),
  surname: words(2, 60),
  gsm: z.string().transform((s, ctx) => {
    const n = trMobile(s);
    if (!n) ctx.addIssue({ code: "custom", message: "gsm" });
    return n ?? "";
  }),
  identityNumber: z
    .string()
    .transform((s) => s.replace(/\s/g, ""))
    .refine(validTckn),
  city: words(2, 40),
  address: z
    .string()
    .trim()
    .min(10)
    .max(300)
    .refine((s) => (s.match(/[\p{L}\d]/gu) ?? []).length >= 8),
  zipCode: z
    .string()
    .trim()
    .regex(/^(\d{5})?$/)
    .optional(),
});
export type BillingDetails = z.infer<typeof billingDetailsSchema>;
