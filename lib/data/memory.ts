import "server-only";
import { z } from "zod";
import { customerKinds, type ActionError } from "@/lib/account/copy";
import type { MemoryKind } from "@/lib/db/types";
import type { MemberContext } from "./context";

export const memoryEntrySchema = z.object({
  kind: z.enum(customerKinds as [MemoryKind, ...MemoryKind[]]),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(8000),
});

/** A customer's own memory entry (source "customer"), through their client (RLS). */
export async function addCustomerMemory(ctx: MemberContext, input: unknown): Promise<{ ok: true } | { ok: false; error: ActionError }> {
  const parsed = memoryEntrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { error } = await ctx.supabase
    .from("brand_memory")
    .insert({ workspace_id: ctx.workspaceId, ...parsed.data, source: "customer", created_by: ctx.user.id });
  return error ? { ok: false, error: "generic" } : { ok: true };
}

/** Edits one of the customer's own entries; the team's entries are never edited here. */
export async function updateCustomerMemory(ctx: MemberContext, id: string, input: unknown): Promise<{ ok: true } | { ok: false; error: ActionError }> {
  const parsed = memoryEntrySchema.safeParse(input);
  if (!parsed.success || !z.uuid().safeParse(id).success) return { ok: false, error: "invalid" };
  const { data, error } = await ctx.supabase
    .from("brand_memory")
    .update(parsed.data)
    .eq("id", id)
    .eq("workspace_id", ctx.workspaceId)
    .eq("source", "customer")
    .select("id");
  if (error) return { ok: false, error: "generic" };
  return data?.length ? { ok: true } : { ok: false, error: "invalid" };
}
