import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { SubscriptionRow, WorkspaceRow } from "@/lib/db/types";
import type { ActionError } from "@/lib/account/copy";
import { memberContext, sessionContext, type UserClient } from "./context";

/** A brand workspace with its current subscription (if a plan was chosen). */
export type WorkspaceSummary = {
  workspace: WorkspaceRow;
  subscription: SubscriptionRow | null;
};

/** The visitor's workspaces, newest first; null when not configured or signed out. */
export async function getMyWorkspaces(): Promise<WorkspaceSummary[] | null> {
  const session = await sessionContext();
  if (!session) return null;
  const { supabase, user } = session;
  const { data: memberships, error } = await supabase.from("memberships").select("workspace_id").eq("user_id", user.id);
  if (error) throw new Error("Could not read memberships");
  const ids = (memberships ?? []).map((m) => m.workspace_id);
  if (ids.length === 0) return [];

  const [{ data: workspaces, error: wsError }, { data: subs, error: subError }] = await Promise.all([
    supabase.from("workspaces").select("*").in("id", ids).order("created_at", { ascending: false }),
    supabase.from("subscriptions").select("*").in("workspace_id", ids).order("created_at", { ascending: false }),
  ]);
  if (wsError || subError) throw new Error("Could not read workspaces");
  return (workspaces ?? []).map((workspace) => ({
    workspace,
    // Newest first, so the first match is the current one.
    subscription: (subs ?? []).find((s) => s.workspace_id === workspace.id) ?? null,
  }));
}

/** One workspace, if the visitor is a member (checked explicitly, then RLS). */
export const getWorkspace = cache(async (id: string): Promise<(WorkspaceSummary & { role: "owner" | "member" }) | null> => {
  const ctx = await memberContext(id);
  if (!ctx) return null;
  const { data: workspace } = await ctx.supabase.from("workspaces").select("*").eq("id", ctx.workspaceId).maybeSingle();
  if (!workspace) return null;
  const subscription = await currentSubscription(ctx.supabase, ctx.workspaceId);
  return { workspace, subscription, role: ctx.role };
});

/** The workspace's current (newest) subscription, read through RLS. */
export async function currentSubscription(supabase: UserClient, workspaceId: string): Promise<SubscriptionRow | null> {
  const { data } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

export const newWorkspaceSchema = z.object({
  brandName: z.string().trim().max(120).nullable(),
  needsName: z.boolean(),
  sector: z.string().trim().max(120).nullable(),
});
export type NewWorkspace = z.infer<typeof newWorkspaceSchema>;

/**
 * Creates a workspace with the visitor as its owner (rpc `create_workspace`: workspace,
 * owner membership and default limits in one transaction, on the server).
 */
export async function createWorkspace(input: NewWorkspace): Promise<{ ok: true; id: string } | { ok: false; error: ActionError }> {
  const parsed = newWorkspaceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const session = await sessionContext();
  if (!session) return { ok: false, error: "signed_out" };
  const { brandName, needsName, sector } = parsed.data;
  const name = needsName ? null : brandName || null;
  if (!name && !needsName) return { ok: false, error: "invalid" };
  const { data, error } = await session.supabase.rpc("create_workspace", { p_brand_name: name, p_needs_name: needsName, p_sector: sector || null });
  if (error || !data) return { ok: false, error: "generic" };
  return { ok: true, id: data };
}
