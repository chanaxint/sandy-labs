/**
 * The short-lived token the site signs for each call to the bot engine (docs/business-bots-
 * platform.md, "Shape"): `<payload>.<signature>`, both base64url; the signature is HMAC-SHA256
 * of the payload with BOT_ENGINE_SECRET. The engine accepts a call only with a valid token
 * that has not expired and names the same workspace, bot, install and action as the call.
 * Pure (node:crypto only), so the unit tests can check both sides.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * settings, document, channels, test, pause, inbox: the site calling the engine. result: the engine calling the
 * site back with a document's result (signed with the same secret).
 */
export type EngineAction = "settings" | "document" | "channels" | "result" | "test" | "pause" | "inbox" | "ask" | "forget" | "remove" | "calls" | "usage";
export type EngineClaims = {
  /** workspace id */
  ws: string;
  bot: string;
  /** bot_installs.id */
  install: string;
  /** the settings revision the call is about */
  rev: number;
  act: EngineAction;
  /** bot_documents.id, for "document" and "result" */
  doc?: string;
  /** issued at / expires, seconds since the epoch */
  iat: number;
  exp: number;
};

/** How long a token lives: one call, with room for clock drift. */
export const engineTokenSeconds = 60;

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function signEngineToken(claims: Omit<EngineClaims, "iat" | "exp">, secret: string, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const payload = b64(JSON.stringify({ ...claims, iat, exp: iat + engineTokenSeconds }));
  const sig = b64(createHmac("sha256", secret).update(payload).digest());
  return `${payload}.${sig}`;
}

/** The engine's side of the check (also used by the tests): the claims, or null. */
export function verifyEngineToken(token: string, secret: string, now = Date.now()): EngineClaims | null {
  const [payload, sig, extra] = token.split(".");
  if (!payload || !sig || extra !== undefined) return null;
  const want = createHmac("sha256", secret).update(payload).digest();
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as EngineClaims;
    const t = Math.floor(now / 1000);
    if (typeof claims.exp !== "number" || claims.exp < t || claims.iat > t + 30) return null;
    return claims;
  } catch {
    return null;
  }
}
