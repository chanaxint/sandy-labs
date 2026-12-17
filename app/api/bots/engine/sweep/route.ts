import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { guarded } from "@/lib/account/guard";
import { engineConfigured } from "@/lib/bots/engine";
import { pauseWithoutAccess, pushLimits, workspacesWithRunningBots } from "@/lib/data/botRunning";
import { sendTrialReminders } from "@/lib/data/trialReminders";
import { fail } from "@/lib/data/http";
import { sendRenewalReminders, sendUsageWarnings } from "@/lib/data/notices";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * The sweep (hourly, by the server's cron: the engine repo's server/sweep.sh; vercel.json if on Vercel): pauses at the bot engine every bot whose brand's plan
 * has ended since (a trial runs out without any event to say so). Called with
 * `Authorization: Bearer <CRON_SECRET>`; 404 without it, so it isn't there for anyone else.
 * It only ever pauses. It also sends the trial-ending e-mail, once per trial, about a day
 * before the end (lib/data/trialReminders.ts), when e-mail is configured.
 */
export const GET = guarded(async (request: NextRequest) => {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (secret.length < 16 || given.length !== want.length || !timingSafeEqual(given, want)) return new NextResponse(null, { status: 404 });
  if (!isSupabaseConfigured()) return fail("not_configured");
  let paused = 0;
  let brands: string[] = [];
  if (engineConfigured()) {
    brands = await workspacesWithRunningBots();
    for (const ws of brands) {
      paused += await pauseWithoutAccess(ws);
      // The plan's limits may have changed since the engine last heard (a trial turned paid).
      await pushLimits(ws);
    }
  }
  const reminded = await sendTrialReminders();
  // Once each: 80% of the month used (engine's count), and a plan paid by hand ending in 3 days.
  const warned = brands.length ? await sendUsageWarnings(brands) : 0;
  const renewals = await sendRenewalReminders();
  return NextResponse.json({ brands: brands.length, paused, reminded, warned, renewals }, { headers: { "cache-control": "no-store" } });
});
