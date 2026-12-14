import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { deleteMyAccount } from "@/lib/data/account";
import { sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const bodySchema = z.object({ email: z.string().min(3).max(254) }).strict();

/** Deletes the signed-in person's account (lib/data/account.ts). 5 an hour per person. */
export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  if (!(await withinLimits({ bucket: "api:account:delete", key: session.user.id, windowSeconds: hour, max: 5 }))) return tooMany(hour);
  const body = bodySchema.safeParse(await readJson(request));
  if (!body.success) return fail("invalid");
  const result = await deleteMyAccount(session, body.data.email);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ ok: true });
});
