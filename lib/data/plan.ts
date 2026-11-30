import "server-only";
import { z } from "zod";
import type { ActionError } from "@/lib/account/copy";
import { bundles, type PlanId } from "@/lib/ecosystem/plans";
import { serviceIds, type ServiceId } from "@/lib/ecosystem/services";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MemberContext } from "./context";
import { currentSubscription } from "./workspaces";

const serviceId = z.enum(serviceIds as [ServiceId, ...ServiceId[]]);

export const planChoiceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("bundle"), id: z.enum(bundles.map((b) => b.id) as [PlanId, ...PlanId[]]) }),
  z.object({ kind: z.literal("single"), id: serviceId }),
  z.object({ kind: z.literal("custom"), services: z.array(serviceId).min(1).max(serviceIds.length) }),
]);
export type PlanChoice = z.infer<typeof planChoiceSchema>;

/**
 * Sets what a workspace subscribes to: a bundle, one service, or a custom set. Written
 * with the admin client (subscriptions are server-only) after the caller's membership
 * check; the status stays "pending" (no billing exists yet). A subscription that is no
 * longer pending is left alone.
 */
export async function setPlan(ctx: MemberContext, input: unknown): Promise<{ ok: true } | { ok: false; error: ActionError }> {
  const parsed = planChoiceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const choice = parsed.data;
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };

  const planId: PlanId | "custom" = choice.kind === "custom" ? "custom" : choice.id;
  const services: ServiceId[] =
    choice.kind === "custom"
      ? serviceIds.filter((id) => choice.services.includes(id))
      : choice.kind === "single"
        ? [choice.id]
        : (bundles.find((b) => b.id === choice.id)?.services ?? []);

  const current = await currentSubscription(ctx.supabase, ctx.workspaceId);
  if (current) {
    if (current.status !== "pending") return { ok: false, error: "not_pending" };
    const { error } = await admin
      .from("subscriptions")
      .update({ plan_id: planId, services })
      .eq("id", current.id)
      .eq("workspace_id", ctx.workspaceId)
      .eq("status", "pending");
    if (error) return { ok: false, error: "generic" };
  } else {
    const { error } = await admin.from("subscriptions").insert({ workspace_id: ctx.workspaceId, plan_id: planId, services, status: "pending" });
    if (error) return { ok: false, error: "generic" };
  }
  return { ok: true };
}
