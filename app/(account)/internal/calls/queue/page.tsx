import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CloserQueue } from "@/components/internal/CloserQueue";
import { InternalShell } from "@/components/internal/InternalShell";
import { loadBoard } from "@/lib/internal/calls/boardServer";
import { closerQueue } from "@/lib/internal/calls/history";
import { staffContext, teamNames } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Closer queue · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The places handed to a closer (the manager: everyone's), docs/call-list.md "The team". */
export default async function QueuePage() {
  if (!isSupabaseConfigured()) notFound();
  const staff = await staffContext();
  if (!staff) notFound();
  if (staff.role === "caller") redirect("/internal/calls");
  const [items, team] = await Promise.all([closerQueue(staff), teamNames(staff)]);
  const names = Object.fromEntries(team.map((m) => [m.user_id, { name: m.display_name, role: m.role }]));
  const board = await loadBoard(staff);
  return (
    <InternalShell role={staff.role} current={"queue"} me={staff.user.id} board={board}>
      <CloserQueue items={items} names={names} manager={staff.role === "manager"} />
    </InternalShell>
  );
}
