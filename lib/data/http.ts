import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { ActionError } from "@/lib/account/copy";

/**
 * Shared by the account API routes (app/api): only same-origin writes are accepted (the
 * Origin header, when the browser sends one, must be this site), and errors are codes
 * with a fitting status, never details.
 */
export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const statusFor: Record<ActionError | "forbidden", number> = {
  not_configured: 503,
  admin_missing: 503,
  signed_out: 401,
  not_member: 404,
  invalid: 400,
  not_pending: 409,
  too_large: 413,
  file_type: 415,
  forbidden: 403,
  not_set_up: 409,
  trial_used: 409,
  already_subscribed: 409,
  not_for_sale: 409,
  payments_closed: 503,
  owner_only: 403,
  provider: 502,
  engine_closed: 503,
  engine_down: 502,
  plan_needed: 403,
  not_tried: 409,
  monthly_limit: 429,
  confirm_mismatch: 400,
  reauth: 401,
  has_members: 409,
  generic: 500,
};

export function fail(error: ActionError | "forbidden") {
  return NextResponse.json({ error }, { status: statusFor[error] });
}

/** A JSON body, or null when it is missing, too large or not JSON. */
export async function readJson(request: NextRequest, maxBytes = 64 * 1024): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > maxBytes) return null;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}
