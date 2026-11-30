import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { MemberRole } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Who is asking, and whether they belong to a workspace. Everything in lib/data starts
 * here: the signed-in visitor's own Supabase client (row-level security applies), their
 * verified user id, and an explicit membership check before any workspace is touched.
 * The admin client (lib/supabase/admin.ts) is only ever used after `memberContext`
 * returned a membership.
 */

export type UserClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;
export type SessionContext = { supabase: UserClient; user: { id: string; email: string | null } };
export type MemberContext = SessionContext & { workspaceId: string; role: MemberRole };

export const workspaceIdSchema = z.uuid();

/** The signed-in visitor and their client, or null (not configured, or signed out). */
export const sessionContext = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { supabase, user: { id: claims.sub, email: (claims.email as string | undefined) ?? null } };
});

/**
 * The visitor's membership of one workspace, checked explicitly (their own membership
 * row, read through RLS), or null: not configured, signed out, a malformed id, or not a
 * member. Callers treat null as "not found" so a workspace's existence is never revealed.
 */
export const memberContext = cache(async (workspaceId: string): Promise<MemberContext | null> => {
  if (!workspaceIdSchema.safeParse(workspaceId).success) return null;
  const session = await sessionContext();
  if (!session) return null;
  const { data, error } = await session.supabase
    .from("memberships")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error || !data) return null;
  return { ...session, workspaceId, role: data.role };
});
