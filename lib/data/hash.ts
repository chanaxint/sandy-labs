import "server-only";
import { createHash, createHmac } from "node:crypto";

/**
 * A one-way hash for identifiers the database should never hold in the clear (IP
 * addresses, e-mails used as rate-limit keys): HMAC-SHA256 keyed with the server's
 * secret, so short values like IPv4 addresses cannot be recovered by trying them all.
 * Without a secret (not configured) it falls back to plain SHA-256. Hex, 64 characters.
 */
export function hashIdentifier(value: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY;
  return secret ? createHmac("sha256", secret).update(value).digest("hex") : createHash("sha256").update(value).digest("hex");
}
