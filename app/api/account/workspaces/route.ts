import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { createWorkspace, getMyWorkspaces } from "@/lib/data/workspaces";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

/** The signed-in visitor's brands (id and name only), for "save my bots' setup to…". */
export const GET = guarded(async () => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const mine = await getMyWorkspaces();
  if (!mine) return fail("signed_out");
  return NextResponse.json(
    { workspaces: mine.map((w) => ({ id: w.workspace.id, name: w.workspace.brand_name })) },
    { headers: { "cache-control": "no-store" } },
  );
});

/** A new brand workspace with the visitor as owner (rpc create_workspace). 10 an hour per user. */
export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  if (!(await withinLimits({ bucket: "api:workspaces:user", key: session.user.id, windowSeconds: hour, max: 10 }))) return tooMany(hour);
  const result = await createWorkspace((await readJson(request)) as never);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ id: result.id }, { status: 201 });
});
