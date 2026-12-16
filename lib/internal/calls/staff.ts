import "server-only";
import { cache } from "react";
import type { CallRole } from "@/lib/db/types";
import { sessionContext, type SessionContext } from "@/lib/data/context";

/**
 * The signed-in user, if they are an active member of the call team (public.internal_staff,
 * migrations 0009 and 0011; the manager adds people on /internal/team), with their role.
 * Null otherwise: the internal pages then answer "not found", so nobody else learns they exist.
 */
export type StaffContext = SessionContext & { role: CallRole };

export const staffContext = cache(async (): Promise<StaffContext | null> => {
  const session = await sessionContext();
  if (!session) return null;
  const { data, error } = await session.supabase.rpc("call_role");
  return !error && (data === "manager" || data === "caller" || data === "closer") ? { ...session, role: data } : null;
});

/** The team's names (everyone on the team may read them: who handed a place over, which closer to pick). */
export async function teamNames(staff: StaffContext): Promise<{ user_id: string; display_name: string; role: CallRole; active: boolean }[]> {
  const { data } = await staff.supabase.rpc("call_team_names");
  return data ?? [];
}
