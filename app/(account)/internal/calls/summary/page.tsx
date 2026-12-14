import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallSummary } from "@/components/internal/CallSummary";
import type { CallLeadStatus } from "@/lib/db/types";
import { staffContext } from "@/lib/internal/calls/staff";
import { weeks, weeksAgo } from "@/lib/internal/calls/summary";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Calls by week · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const statuses: CallLeadStatus[] = ["new", "called", "meeting", "customer", "closed", "no_phone", "refused"];

/** The owner's weekly sales log from the call list (docs/call-list.md). Staff only. */
export default async function CallSummaryPage() {
  if (!isSupabaseConfigured()) notFound();
  const staff = await staffContext();
  if (!staff) notFound();
  const db = staff.supabase;
  const since = weeksAgo(12);
  const [logs, usage, scanned, ...counts] = await Promise.all([
    db.from("call_logs").select("called_at, outcome, no_reason").gte("called_at", since).order("called_at", { ascending: false }).limit(10_000),
    db.from("places_api_usage").select("month, details_count").order("month", { ascending: false }).limit(1),
    db.from("call_scan_progress").select("province", { count: "exact", head: true }).not("last_scanned_at", "is", null),
    ...statuses.map((s) => db.from("call_leads").select("place_id", { count: "exact", head: true }).eq("status", s)),
  ]);
  const pipeline = Object.fromEntries(statuses.map((s, i) => [s, counts[i]?.count ?? 0])) as Record<CallLeadStatus, number>;
  return (
    <CallSummary
      weeks={weeks(logs.data ?? [])}
      pipeline={pipeline}
      usage={usage.data?.[0] ?? null}
      searchesDone={scanned.count ?? 0}
    />
  );
}
