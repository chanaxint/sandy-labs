import { guarded } from "@/lib/account/guard";
import { fail } from "@/lib/data/http";
import { staffContext, teamNames } from "@/lib/internal/calls/staff";
import { logCsv } from "@/lib/internal/calls/summary";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** The whole call log as CSV for Excel (place IDs, provinces and the owner's notes; no Google content). Staff only. */
export const GET = guarded(async () => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const staff = await staffContext();
  if (!staff) return fail("not_member");
  const { data: logs, error } = await staff.supabase
    .from("call_logs")
    .select("called_at, place_id, outcome, no_reason, next_step, notes, talk_seconds, created_by")
    .order("called_at", { ascending: false })
    .limit(20_000);
  if (error) return fail("generic");
  const ids = [...new Set((logs ?? []).map((l) => l.place_id))];
  const provinces = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await staff.supabase.from("call_leads").select("place_id, province").in("place_id", ids.slice(i, i + 200));
    for (const r of data ?? []) provinces.set(r.place_id, r.province);
  }
  const names = new Map((await teamNames(staff)).map((m) => [m.user_id, m.display_name]));
  const csv = "﻿" + logCsv(logs ?? [], (id) => provinces.get(id) ?? "", (id) => (id ? (names.get(id) ?? "") : ""));
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="call-log.csv"',
      "cache-control": "no-store",
    },
  });
});
