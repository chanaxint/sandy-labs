import { NextResponse } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { exportMyData } from "@/lib/data/account";
import { sessionContext } from "@/lib/data/context";
import { fail } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

/** The signed-in person's data as one JSON file (KVKK / GDPR access and portability). 10 an hour. */
export const GET = guarded(async () => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  if (!(await withinLimits({ bucket: "api:account:export", key: session.user.id, windowSeconds: hour, max: 10 }))) return tooMany(hour);
  const data = await exportMyData(session);
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="sandy-labs-data-${day}.json"`,
      "cache-control": "no-store",
    },
  });
});
