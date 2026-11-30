import { NextResponse } from "next/server";
import { sessionContext } from "@/lib/data/context";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

/** Whether accounts are connected and the visitor is signed in (for the start flow's summary). No personal data. */
export async function GET() {
  const configured = isSupabaseConfigured();
  const signedIn = configured ? Boolean(await sessionContext()) : false;
  return NextResponse.json({ configured, signedIn }, { headers: { "cache-control": "no-store" } });
}
