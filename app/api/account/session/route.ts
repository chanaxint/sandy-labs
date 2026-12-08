import { NextResponse } from "next/server";
import { sessionContext } from "@/lib/data/context";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

/**
 * Whether accounts are connected and the visitor is signed in (the start flow's summary,
 * the headers' account links). No personal data. A failure reads as signed out.
 */
export async function GET() {
  const configured = isSupabaseConfigured();
  let signedIn = false;
  if (configured) {
    try {
      signedIn = Boolean(await sessionContext());
    } catch {
      signedIn = false;
    }
  }
  return NextResponse.json({ configured, signedIn }, { headers: { "cache-control": "no-store" } });
}
