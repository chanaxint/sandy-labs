import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CallList } from "@/components/internal/CallList";
import { InternalShell } from "@/components/internal/InternalShell";
import { loadBoard } from "@/lib/internal/calls/boardServer";
import { staffContext, teamNames } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Calls · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * A cold caller's list for the day (docs/call-list.md). Team members only: anyone else gets
 * "not found". Closers have no list of their own: they go to their queue.
 */
export default async function CallsPage() {
  if (!isSupabaseConfigured()) notFound();
  const staff = await staffContext();
  if (!staff) notFound();
  if (staff.role === "closer") redirect("/internal/calls/queue");
  const closers = (await teamNames(staff)).filter((m) => m.active && m.role === "closer").map(({ user_id, display_name }) => ({ user_id, display_name }));
  const board = await loadBoard(staff);
  return (
    <InternalShell role={staff.role} current={"list"} me={staff.user.id} board={board}>
      <CallList closers={closers} />
    </InternalShell>
  );
}
