import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlaceView } from "@/components/internal/CloserQueue";
import { InternalShell } from "@/components/internal/InternalShell";
import { loadBoard } from "@/lib/internal/calls/boardServer";
import { placeHistory } from "@/lib/internal/calls/history";
import { staffContext, teamNames } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "A place · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** One place's whole history and its buttons (docs/call-list.md). Only for members who may see it. */
export default async function PlacePage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) notFound();
  const staff = await staffContext();
  if (!staff) notFound();
  const { id } = await params;
  const [item, team] = await Promise.all([placeHistory(staff, decodeURIComponent(id)), teamNames(staff)]);
  if (!item) notFound();
  const names = Object.fromEntries(team.map((m) => [m.user_id, { name: m.display_name, role: m.role }]));
  const closers = team.filter((m) => m.active && m.role === "closer").map(({ user_id, display_name }) => ({ user_id, display_name }));
  const board = await loadBoard(staff);
  return (
    <InternalShell role={staff.role} current={staff.role === "caller" ? "list" : "queue"} me={staff.user.id} board={board}>
      <PlaceView item={item} names={names} role={staff.role} closers={closers} />
    </InternalShell>
  );
}
