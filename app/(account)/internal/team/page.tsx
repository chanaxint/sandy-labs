import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InternalShell } from "@/components/internal/InternalShell";
import { loadBoard } from "@/lib/internal/calls/boardServer";
import { TeamManager } from "@/components/internal/TeamManager";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Team · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The call team, for the manager only (docs/call-list.md "The team"). */
export default async function TeamPage() {
  if (!isSupabaseConfigured()) notFound();
  const staff = await staffContext();
  if (!staff || staff.role !== "manager") notFound();
  const { data } = await staff.supabase.rpc("call_team");
  const board = await loadBoard(staff);
  return (
    <InternalShell role={"manager"} current={"team"} me={staff.user.id} board={board}>
      <TeamManager members={data ?? []} me={staff.user.id} />
    </InternalShell>
  );
}
