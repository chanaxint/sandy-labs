import { z } from "zod";

/**
 * The engine's answer for today's list (engine: engine/calls/routes.py). Names, numbers and
 * addresses in it are Google's, fetched now for this page only: never stored, by the site or
 * the engine (Places API policies).
 */
const status = z.enum(["new", "called", "callback", "interested", "meeting", "customer", "lost", "closed", "no_phone", "refused"]);
const text = (max: number) => z.string().max(max).nullable().optional();

export const todayRowSchema = z.object({
  place_id: z.string().min(10).max(400),
  province: z.string().max(40),
  category: z.string().max(80),
  status,
  name: text(300),
  phone: text(40),
  website: z
    .string()
    .max(2000)
    .regex(/^https?:\/\//)
    .nullable()
    .optional(),
  address: text(500),
  area: text(60),
});

export const todaySchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  ready: z.boolean(),
  reason: z.enum(["weekend", "already"]).nullable(),
  rows: z.array(todayRowSchema).max(300),
  quota: z.object({ used: z.number().int().min(0), cap: z.number().int().min(0), stopped: z.boolean() }),
  skipped: z.object({ closed: z.number().int().min(0), no_phone: z.number().int().min(0) }),
  fetches: z.number().int().min(0),
});

const quota = z.object({ used: z.number().int().min(0), cap: z.number().int().min(0), stopped: z.boolean() });

/** The engine's answer for places that are the member's (a closer's handed places, one place's page). */
export const placesSchema = z.object({
  rows: z.array(todayRowSchema).max(100),
  quota,
  refused: z.number().int().min(0),
});

export type TodayRow = z.infer<typeof todayRowSchema>;
export type Places = z.infer<typeof placesSchema>;
export type Today = z.infer<typeof todaySchema>;

/** A tel: link for a Turkish national number ("0332 123 45 67" → tel:+903321234567). */
export function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("90") && digits.length === 12) return `tel:+${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `tel:+90${digits.slice(1)}`;
  return `tel:${digits}`;
}

/** The website as people read it (no scheme, no trailing slash). */
export function siteLabel(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}
