import "server-only";
import { createResendSender } from "./resend";
import type { EmailSender } from "./types";

export type { EmailMessage, EmailResult, EmailSender } from "./types";

/**
 * E-mail settings, from the environment (never from the repo):
 *   RESEND_API_KEY    the Resend API key (server only)
 *   EMAIL_FROM        the sender, on a domain verified with the provider, e.g. "Sandy Labs <hello@…>"
 *   CONTACT_TO_EMAIL  where contact form notifications go (comma-separated for several)
 * Until all three are set, nothing is sent and the contact form says so.
 */
export function emailSender(): EmailSender | null {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.EMAIL_FROM) return null;
  return createResendSender(key);
}

export const emailFrom = () => process.env.EMAIL_FROM ?? "";

/** The contact form's recipients, or [] when not set. */
export function contactRecipients(): string[] {
  return (process.env.CONTACT_TO_EMAIL ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** True when contact form notifications can be sent. */
export function isContactEmailConfigured(): boolean {
  return emailSender() !== null && contactRecipients().length > 0;
}
