"use server";

import { redirect } from "next/navigation";
import type { ActionError } from "@/lib/account/copy";
import { createWorkspace } from "@/lib/data/workspaces";

export type CreateState = { error?: ActionError };

/** "Create a workspace" on the dashboard: the visitor becomes its owner, then lands in it. */
export async function createWorkspaceAction(_prev: CreateState, form: FormData): Promise<CreateState> {
  const text = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const result = await createWorkspace({
    brandName: text("brandName").trim() || null,
    needsName: form.get("needsName") === "on",
    sector: text("sector").trim() || null,
  });
  if (!result.ok) return { error: result.error };
  redirect(`/workspace/${result.id}`);
}
