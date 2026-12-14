import "server-only";
import { cache } from "react";
import { sessionContext, type SessionContext } from "@/lib/data/context";

/**
 * The signed-in user, if they are staff (public.internal_staff, migration 0009; added by hand,
 * docs/call-list.md). Null otherwise: the internal pages then answer "not found", so nobody
 * else learns they exist.
 */
export const staffContext = cache(async (): Promise<SessionContext | null> => {
  const session = await sessionContext();
  if (!session) return null;
  const { data, error } = await session.supabase.rpc("is_internal_staff");
  return !error && data === true ? session : null;
});
