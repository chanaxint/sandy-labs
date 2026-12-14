/**
 * The customer assistant's inbox: the requests (an appointment, a call back) and handovers its
 * website chat took, as the bot engine keeps them (GET /v1/installs/{id}/inbox). The engine's
 * answer is checked here before anything is shown: only these fields, capped, nothing else.
 * Pure, so the unit tests check it.
 */
import { z } from "zod";

const text = (max: number) =>
  z
    .string()
    .nullish()
    .transform((v) => (v ? v.slice(0, max) : null));

const line = z.object({
  role: z.enum(["customer", "assistant", "team"]),
  text: z.string().transform((v) => v.slice(0, 2000)),
  at: z.string().max(40),
});

const request = z.object({
  id: z.number().int().positive(),
  kind: text(60),
  name: text(120),
  reach: text(120),
  service: text(300),
  preference: text(300),
  detail: text(1000),
  status: z.enum(["new", "done"]),
  at: z.string().max(40),
  conversation: z.array(line).max(12).catch([]),
});

export const inboxSchema = z.object({
  requests: z.array(request).max(50),
  new: z.number().int().min(0),
  more: z.boolean(),
});

export type InboxRequest = z.infer<typeof request>;
export type Inbox = z.infer<typeof inboxSchema>;

export function readInbox(body: unknown): Inbox | null {
  const parsed = inboxSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

/** A handover to a person (personele_devret) rather than a request the assistant took. */
export const isHandover = (r: Pick<InboxRequest, "kind">) => r.kind === "Ekibe devir";

/** A phone number or e-mail address to reach the visitor by, as a link (tel:/mailto:), or null. */
export function reachHref(reach: string | null): string | null {
  if (!reach) return null;
  const v = reach.trim();
  if (/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(v)) return `mailto:${v}`;
  const digits = v.replace(/[\s().-]/g, "");
  if (/^\+?\d{7,15}$/.test(digits)) return `tel:${digits.startsWith("0") && digits.length === 11 ? `+9${digits}` : digits}`;
  return null;
}
