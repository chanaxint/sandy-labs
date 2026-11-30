"use server";

import { revalidatePath } from "next/cache";
import type { ActionError } from "@/lib/account/copy";
import { memberContext } from "@/lib/data/context";
import { deleteFile } from "@/lib/data/files";
import { addCustomerMemory, updateCustomerMemory } from "@/lib/data/memory";
import { setPlan } from "@/lib/data/plan";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * The workspace's own changes (memory entries, the plan, deleting a file). Each checks the
 * visitor's membership of `workspaceId` first; lib/data does the rest.
 */
export type ActionState = { error?: ActionError; ok?: boolean };

async function member(workspaceId: string) {
  if (!isSupabaseConfigured()) return { error: "not_configured" as const };
  const ctx = await memberContext(workspaceId);
  return ctx ? { ctx } : { error: "not_member" as const };
}

const text = (form: FormData, k: string) => {
  const v = form.get(k);
  return typeof v === "string" ? v : "";
};

export async function addMemoryAction(workspaceId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const m = await member(workspaceId);
  if (!m.ctx) return { error: m.error };
  const r = await addCustomerMemory(m.ctx, { kind: text(form, "kind"), title: text(form, "title"), body: text(form, "body") });
  if (!r.ok) return { error: r.error };
  revalidatePath(`/workspace/${workspaceId}`, "layout");
  return { ok: true };
}

export async function updateMemoryAction(workspaceId: string, entryId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const m = await member(workspaceId);
  if (!m.ctx) return { error: m.error };
  const r = await updateCustomerMemory(m.ctx, entryId, { kind: text(form, "kind"), title: text(form, "title"), body: text(form, "body") });
  if (!r.ok) return { error: r.error };
  revalidatePath(`/workspace/${workspaceId}`, "layout");
  return { ok: true };
}

export async function setPlanAction(workspaceId: string, choice: unknown): Promise<ActionState> {
  const m = await member(workspaceId);
  if (!m.ctx) return { error: m.error };
  const r = await setPlan(m.ctx, choice);
  if (!r.ok) return { error: r.error };
  revalidatePath(`/workspace/${workspaceId}`, "layout");
  return { ok: true };
}

export async function deleteFileAction(workspaceId: string, fileId: string): Promise<ActionState> {
  const m = await member(workspaceId);
  if (!m.ctx) return { error: m.error };
  const r = await deleteFile(m.ctx, fileId);
  if (!r.ok) return { error: r.error };
  revalidatePath(`/workspace/${workspaceId}/files`);
  return { ok: true };
}
