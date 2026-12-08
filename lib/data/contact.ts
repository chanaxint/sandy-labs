import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashIdentifier } from "./hash";

/** The contact form's fields, with the same limits as public.contact_messages (0003). */
export const contactMessageSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z
    .string()
    .trim()
    .min(3)
    .max(254)
    .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/),
  company: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((v) => v || null),
  topic: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(5000),
  lang: z.enum(["en", "tr"]).default("en"),
});
export type ContactMessageInput = z.input<typeof contactMessageSchema> & {
  /** The sender's IP address, if known: stored only as a keyed hash. */
  ip?: string | null;
};

export type SaveContactResult = { stored: true } | { stored: false; reason: "not_configured" | "invalid" | "error" };

/**
 * Stores a contact form message (admin client: the table has no browser access at all).
 * Returns { stored: false, reason: "not_configured" } while Supabase isn't configured, so
 * the form can say honestly that nothing was sent.
 */
export async function saveContactMessage(input: ContactMessageInput): Promise<SaveContactResult> {
  const parsed = contactMessageSchema.safeParse(input);
  if (!parsed.success) return { stored: false, reason: "invalid" };
  const admin = createAdminClient();
  if (!admin) return { stored: false, reason: "not_configured" };
  const m = parsed.data;
  const { error } = await admin.from("contact_messages").insert({
    name: m.name,
    email: m.email,
    company: m.company,
    topic: m.topic,
    message: m.message,
    lang: m.lang,
    ip_hash: input.ip ? hashIdentifier(input.ip) : null,
  });
  if (error) return { stored: false, reason: "error" };
  return { stored: true };
}
