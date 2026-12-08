/**
 * A provider-agnostic way to send one e-mail (lib/email/index.ts picks the provider).
 * Add a provider by implementing `EmailSender`; callers never import a provider directly.
 */
export type EmailMessage = {
  from: string;
  to: string[];
  subject: string;
  /** Plain text only: nothing a visitor typed is ever rendered as HTML. */
  text: string;
  /** Where a reply goes (the visitor's address, for the contact form). */
  replyTo?: string;
};

export type EmailResult = { ok: true; id?: string } | { ok: false; error: string };

export interface EmailSender {
  readonly provider: string;
  send(message: EmailMessage): Promise<EmailResult>;
}
