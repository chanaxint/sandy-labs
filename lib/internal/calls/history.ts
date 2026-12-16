import "server-only";
import type { CallDiscoveryNoteRow, CallLeadRow, CallLogRow } from "@/lib/db/types";
import type { StaffContext } from "./staff";

/**
 * Places with their history for the closer queue and a place's page (docs/call-list.md): our
 * own rows only (place IDs, provinces, statuses, the team's calls and notes), read through the
 * member's own client, so row-level security decides what they see.
 */
export type PlaceHistory = {
  lead: Pick<CallLeadRow, "place_id" | "province" | "category" | "status" | "owner_id" | "closer_id" | "callback_at" | "handed_at">;
  logs: Pick<CallLogRow, "id" | "called_at" | "outcome" | "no_reason" | "next_step" | "notes" | "created_by" | "role" | "closer_id" | "callback_at" | "talk_seconds">[];
  notes: Omit<CallDiscoveryNoteRow, "place_id">[];
};

const leadCols = "place_id, province, category, status, owner_id, closer_id, callback_at, handed_at";
const logCols = "id, place_id, called_at, outcome, no_reason, next_step, notes, created_by, role, closer_id, callback_at, talk_seconds";
const noteCols = "id, place_id, noted_at, last_problem, current_solution, its_cost, last_stockout, how_orders_are_calculated, accounting_software, can_export_excel, created_by";

async function withHistory(staff: StaffContext, leads: PlaceHistory["lead"][]): Promise<PlaceHistory[]> {
  if (!leads.length) return [];
  const ids = leads.map((l) => l.place_id);
  const [logs, notes] = await Promise.all([
    staff.supabase.from("call_logs").select(logCols).in("place_id", ids).order("called_at", { ascending: true }).limit(2000),
    staff.supabase.from("call_discovery_notes").select(noteCols).in("place_id", ids).order("noted_at", { ascending: true }).limit(500),
  ]);
  return leads.map((lead) => ({
    lead,
    logs: (logs.data ?? []).filter((l) => l.place_id === lead.place_id),
    notes: (notes.data ?? []).filter((n) => n.place_id === lead.place_id),
  }));
}

/** A closer's open places (the manager: everyone's), meetings first by date, then the newest handed. */
export async function closerQueue(staff: StaffContext): Promise<PlaceHistory[]> {
  let q = staff.supabase.from("call_leads").select(leadCols).in("status", ["interested", "meeting"]);
  if (staff.role !== "manager") q = q.eq("closer_id", staff.user.id);
  const { data } = await q.order("handed_at", { ascending: false }).limit(100);
  const leads = (data ?? []).sort((a, b) => {
    if (a.status !== b.status) return a.status === "meeting" ? -1 : 1;
    if (a.status === "meeting") return (a.callback_at ?? "").localeCompare(b.callback_at ?? "");
    return (b.handed_at ?? "").localeCompare(a.handed_at ?? "");
  });
  return withHistory(staff, leads);
}

/** One place with its whole history, if this member may see it. */
export async function placeHistory(staff: StaffContext, placeId: string): Promise<PlaceHistory | null> {
  if (!/^[A-Za-z0-9_-]{10,400}$/.test(placeId)) return null;
  const { data } = await staff.supabase.from("call_leads").select(leadCols).eq("place_id", placeId).maybeSingle();
  if (!data) return null;
  return (await withHistory(staff, [data]))[0] ?? null;
}
