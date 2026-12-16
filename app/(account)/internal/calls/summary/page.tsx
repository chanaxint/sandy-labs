import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallSummary } from "@/components/internal/CallSummary";
import { InternalShell } from "@/components/internal/InternalShell";
import { loadBoard } from "@/lib/internal/calls/boardServer";
import { TeamNumbers } from "@/components/internal/TeamNumbers";
import type { CallLeadStatus } from "@/lib/db/types";
import { staffContext, teamNames } from "@/lib/internal/calls/staff";
import { weeks, weeksAgo } from "@/lib/internal/calls/summary";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Numbers · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const statuses: CallLeadStatus[] = ["new", "called", "callback", "interested", "meeting", "customer", "lost", "closed", "no_phone", "refused"];

/**
 * The numbers (docs/call-list.md): each person's for today, 7 and 30 days; for the manager also
 * the weekly log, every place by status and the CSV. A caller or closer sees their own line only.
 */
export default async function CallSummaryPage() {
  if (!isSupabaseConfigured()) notFound();
  const staff = await staffContext();
  if (!staff) notFound();
  const db = staff.supabase;
  const manager = staff.role === "manager";
  const [team, board] = await Promise.all([teamNames(staff), loadBoard(staff)]);
  // The last 30 days for the people table (a member's own calls only, unless they manage).
  let recent = db.from("call_logs").select("called_at, outcome, created_by, closer_id, talk_seconds").gte("called_at", weeksAgo(31 / 7)).order("called_at", { ascending: false }).limit(20_000);
  if (!manager) recent = recent.eq("created_by", staff.user.id);
  const numbers = <TeamNumbers logs={(await recent).data ?? []} team={team} manager={manager} me={staff.user.id} />;
  if (!manager)
    return (
      <InternalShell role={staff.role} current="numbers" me={staff.user.id} board={board}>
        {numbers}
      </InternalShell>
    );

  const [logs, usage, scanned, ...counts] = await Promise.all([
    db.from("call_logs").select("called_at, outcome, no_reason").gte("called_at", weeksAgo(12)).order("called_at", { ascending: false }).limit(20_000),
    db.from("places_api_usage").select("month, details_count").order("month", { ascending: false }).limit(1),
    db.from("call_scan_progress").select("province", { count: "exact", head: true }).not("last_scanned_at", "is", null),
    ...statuses.map((s) => db.from("call_leads").select("place_id", { count: "exact", head: true }).eq("status", s)),
  ]);
  const pipeline = Object.fromEntries(statuses.map((s, i) => [s, counts[i]?.count ?? 0])) as Record<CallLeadStatus, number>;
  return (
    <InternalShell role="manager" current="numbers" me={staff.user.id} board={board}>
      {numbers}
      <CallSummary weeks={weeks(logs.data ?? [])} pipeline={pipeline} usage={usage.data?.[0] ?? null} searchesDone={scanned.count ?? 0} />
    </InternalShell>
  );
}
