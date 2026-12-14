import "server-only";
import type { ActionError } from "@/lib/account/copy";
import { reauthSeconds, signedInWithin } from "@/lib/account/recent";
import { cancelSubscription, iyzicoConfigured } from "@/lib/billing/iyzico";
import { engineConfigured, removeInstall } from "@/lib/bots/engine";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SessionContext } from "./context";
import { bucket } from "./files";

/**
 * The person's own data (KVKK art. 11, GDPR art. 15/17/20): everything their account can read,
 * as one JSON file, and the account's deletion. Reads go through their own RLS client, so the
 * export holds exactly what they may see. Deletion runs on the server with the admin client,
 * only for the signed-in person, after a fresh sign-in and their typed e-mail address.
 */

type Fail = { ok: false; error: ActionError };
const live = ["trialing", "pending", "active", "past_due", "suspended"];

/** Brand tables exported per workspace (all members-read under RLS). */
const brandTables = [
  "onboarding_submissions",
  "subscriptions",
  "workspace_limits",
  "brand_memory",
  "brand_files",
  "agent_tasks",
  "agent_steps",
  "deliverables",
  "assistant_messages",
  "usage_events",
  "bot_installs",
  "bot_documents",
  "bot_subscriptions",
] as const;

export async function exportMyData(session: SessionContext): Promise<Record<string, unknown>> {
  const db = session.supabase;
  const { data: profile } = await db.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
  const { data: memberships } = await db.from("memberships").select("workspace_id, role, created_at").eq("user_id", session.user.id);
  const brands = [];
  for (const m of memberships ?? []) {
    const { data: workspace } = await db.from("workspaces").select("*").eq("id", m.workspace_id).maybeSingle();
    const tables: Record<string, unknown[]> = {};
    for (const table of brandTables) {
      const { data } = await db.from(table).select("*").eq("workspace_id", m.workspace_id).limit(5000);
      tables[table] = (data ?? []) as unknown[];
    }
    brands.push({ role: m.role, member_since: m.created_at, workspace, ...tables });
  }
  return {
    exported_at: new Date().toISOString(),
    about:
      "Everything your Sandy Labs account can read. Files themselves are listed (brand_files, bot_documents) and can be downloaded from each workspace. Requests your website chat took are on the assistant's inbox page.",
    account: { id: session.user.id, email: session.user.email, profile },
    brands,
  };
}

/** What deleting the account would do: brands deleted with it, brands only left. */
export type DeletionPlan = { remove: { id: string; name: string | null }[]; leave: { id: string; name: string | null }[]; blocked: { id: string; name: string | null }[] };

export async function deletionPlan(session: SessionContext): Promise<DeletionPlan | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data: mine, error } = await admin.from("memberships").select("workspace_id, role").eq("user_id", session.user.id);
  if (error) throw new Error("Could not read memberships");
  const plan: DeletionPlan = { remove: [], leave: [], blocked: [] };
  for (const m of mine ?? []) {
    const { data: ws } = await admin.from("workspaces").select("id, brand_name").eq("id", m.workspace_id).maybeSingle();
    const brand = { id: m.workspace_id, name: ws?.brand_name ?? null };
    if (m.role !== "owner") {
      plan.leave.push(brand);
      continue;
    }
    const { data: others } = await admin.from("memberships").select("user_id, role").eq("workspace_id", m.workspace_id).neq("user_id", session.user.id);
    if ((others ?? []).some((o) => o.role === "owner")) plan.leave.push(brand);
    // The only owner of a brand others still use: it can't be deleted from under them.
    else if ((others ?? []).length) plan.blocked.push(brand);
    else plan.remove.push(brand);
  }
  return plan;
}

/**
 * Deletes the signed-in person's account. For each brand they alone own: the paid bot
 * subscription is cancelled at iyzico, the bot engine forgets every install, the stored files
 * go, then the brand (its rows cascade). Brands with another owner are only left. Any step
 * that fails stops it before the account goes, so nothing is left half-deleted and unpaid
 * charges never outlive the account.
 */
export async function deleteMyAccount(session: SessionContext, confirmEmail: string): Promise<{ ok: true } | Fail> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };
  const email = (session.user.email ?? "").trim().toLowerCase();
  if (!email || confirmEmail.trim().toLowerCase() !== email) return { ok: false, error: "confirm_mismatch" };
  const { data } = await session.supabase.auth.getClaims();
  if (!signedInWithin(data?.claims, reauthSeconds)) return { ok: false, error: "reauth" };

  const plan = await deletionPlan(session);
  if (!plan) return { ok: false, error: "admin_missing" };
  if (plan.blocked.length) return { ok: false, error: "has_members" };

  for (const { id } of plan.remove) {
    // 1. No charge may outlive the brand.
    const { data: subs } = await admin.from("bot_subscriptions").select("status, provider_ref").eq("workspace_id", id);
    for (const sub of subs ?? []) {
      if (!sub.provider_ref || !live.includes(sub.status)) continue;
      if (!iyzicoConfigured() || !(await cancelSubscription(sub.provider_ref))) return { ok: false, error: "provider" };
    }
    // 2. The engine forgets every install it may hold.
    const { data: installs } = await admin.from("bot_installs").select("id, workspace_id, bot, revision, status, engine_revision").eq("workspace_id", id);
    for (const inst of installs ?? []) {
      const held = inst.engine_revision !== null || ["testing", "live", "paused"].includes(inst.status);
      if (inst.status === "setup" && !held) continue;
      if (!engineConfigured()) {
        if (held) return { ok: false, error: "engine_down" };
        continue;
      }
      if (!(await removeInstall(inst))) return { ok: false, error: "engine_down" };
    }
    // 3. Stored files (brand files and bot documents), then the brand itself.
    const paths: string[] = [];
    const { data: files } = await admin.from("brand_files").select("storage_path").eq("workspace_id", id);
    const { data: docs } = await admin.from("bot_documents").select("storage_path").eq("workspace_id", id);
    for (const row of [...(files ?? []), ...(docs ?? [])]) if (row.storage_path.startsWith(`${id}/`)) paths.push(row.storage_path);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) return { ok: false, error: "generic" };
    }
    const { error } = await admin.from("workspaces").delete().eq("id", id);
    if (error) return { ok: false, error: "generic" };
  }

  // Their messages through the contact form, then the account (profile and memberships cascade).
  for (const address of new Set([session.user.email ?? "", email])) await admin.from("contact_messages").delete().eq("email", address);
  const { error } = await admin.auth.admin.deleteUser(session.user.id);
  if (error) return { ok: false, error: "generic" };
  await session.supabase.auth.signOut().catch(() => undefined);
  return { ok: true };
}
