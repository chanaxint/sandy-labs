import "server-only";
import type { EmailMessage, EmailResult, EmailSender } from "./types";

/**
 * Resend (resend.com) through its REST API, without its SDK:
 *   POST https://api.resend.com/emails
 *   Authorization: Bearer <RESEND_API_KEY>
 *   { from, to: string[], subject, text, reply_to? }  →  200 { id }
 * The REST API names the reply address `reply_to` (the Node SDK calls it `replyTo`).
 * `from` must be on a domain verified in the Resend dashboard.
 */
export function createResendSender(apiKey: string): EmailSender {
  return {
    provider: "resend",
    async send(message: EmailMessage): Promise<EmailResult> {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: message.from,
            to: message.to,
            subject: message.subject,
            text: message.text,
            ...(message.replyTo ? { reply_to: message.replyTo } : {}),
          }),
          signal: AbortSignal.timeout(10_000),
          cache: "no-store",
        });
        if (!res.ok) return { ok: false, error: `resend_${res.status}` };
        const data = (await res.json().catch(() => null)) as { id?: unknown } | null;
        return { ok: true, id: typeof data?.id === "string" ? data.id : undefined };
      } catch {
        return { ok: false, error: "resend_unreachable" };
      }
    },
  };
}
