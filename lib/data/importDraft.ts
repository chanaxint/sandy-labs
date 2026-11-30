import "server-only";
import { z } from "zod";
import type { ActionError } from "@/lib/account/copy";
import { bundles, type PlanId } from "@/lib/ecosystem/plans";
import { getService, serviceIds, type ServiceId } from "@/lib/ecosystem/services";
import type { Lang } from "@/lib/i18n/types";
import { designStyles, sectors, siteTypes, type DesignStyle, type SiteType } from "@/lib/site/create";
import { chosenServices, planFor, type StartDraft } from "@/lib/site/start";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberContext, sessionContext } from "./context";

const serviceId = z.enum(serviceIds as [ServiceId, ...ServiceId[]]);
const bundleId = z.enum(bundles.map((b) => b.id) as [PlanId, ...PlanId[]]);
const siteType = z.enum(Object.keys(siteTypes) as [SiteType, ...SiteType[]]);
const designStyle = z.enum(designStyles.map((d) => d.id) as [DesignStyle, ...DesignStyle[]]);

/** The start flow's draft as sent from the browser (lib/site/start.ts StartDraft, v1). */
export const startDraftSchema = z.object({
  v: z.literal(1),
  savedAt: z.string().max(40),
  brand: z.object({ name: z.string().trim().max(120), needsName: z.boolean() }),
  sector: z.string().max(40).nullable(),
  sectorOther: z.string().trim().max(120),
  choice: z.union([z.object({ kind: z.literal("bundle"), id: bundleId }), z.object({ kind: z.literal("single"), id: serviceId })]).nullable(),
  site: siteType.nullable(),
  style: designStyle.nullable(),
  brief: z.string().trim().max(8000),
  finished: z.boolean(),
});

const labels = {
  profileTitle: { en: "Brand profile (from the start flow)", tr: "Marka profili (başlangıç akışından)" },
  briefTitle: { en: "The brand in the customer's words", tr: "Müşterinin kendi sözleriyle marka" },
  brand: { en: "Brand", tr: "Marka" },
  needsName: { en: "Needs a name", tr: "İsim arıyor" },
  industry: { en: "Industry", tr: "Sektör" },
  need: { en: "Chose", tr: "Seçim" },
  site: { en: "Website", tr: "Web sitesi" },
  style: { en: "Design style", tr: "Tasarım tarzı" },
};

/**
 * Saves a start-flow draft to the signed-in visitor's account: a new workspace (they own
 * it), the submission as sent, a pending subscription for the chosen bundle or service
 * (nothing is billed: billing opens at launch), and the answers as the first brand memory
 * (source "customer"). The workspace is created first; if a later write fails the
 * workspace still exists and the error is reported.
 */
export async function importStartDraft(input: unknown, lang: Lang): Promise<{ ok: true; workspaceId: string } | { ok: false; error: ActionError }> {
  const parsed = startDraftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const draft = parsed.data as StartDraft;
  const session = await sessionContext();
  if (!session) return { ok: false, error: "signed_out" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };

  const needsName = draft.brand.needsName || !draft.brand.name;
  const sector = draft.sector === "other" ? draft.sectorOther || null : draft.sector && sectors.some((s) => s.id === draft.sector) ? draft.sector : null;
  const { data: workspaceId, error: rpcError } = await session.supabase.rpc("create_workspace", {
    p_brand_name: needsName ? null : draft.brand.name,
    p_needs_name: needsName,
    p_sector: sector,
  });
  if (rpcError || !workspaceId) return { ok: false, error: "generic" };

  // Membership checked explicitly before anything else is written (and before the admin client).
  const ctx = await memberContext(workspaceId);
  if (!ctx || ctx.user.id !== session.user.id) return { ok: false, error: "not_member" };
  const { supabase, user } = ctx;
  const services = chosenServices(draft.choice);
  const withSite = services.includes("sites");

  const submission = await supabase.from("onboarding_submissions").insert({
    workspace_id: workspaceId,
    draft_version: draft.v,
    choice_kind: draft.choice?.kind ?? null,
    choice_id: draft.choice?.id ?? null,
    site_type: withSite ? draft.site : null,
    design_style: withSite ? draft.style : null,
    brief: draft.brief || null,
    raw: JSON.parse(JSON.stringify(draft)),
  });
  if (submission.error) return { ok: false, error: "generic" };

  if (draft.choice) {
    const sub = await admin.from("subscriptions").insert({ workspace_id: workspaceId, plan_id: draft.choice.id, services, status: "pending" });
    if (sub.error) return { ok: false, error: "generic" };
  }

  const plan = planFor(draft.choice);
  const industry = draft.sector === "other" ? draft.sectorOther : sectors.find((s) => s.id === draft.sector)?.label[lang];
  const profile = [
    `${labels.brand[lang]}: ${needsName ? labels.needsName[lang] : draft.brand.name}`,
    industry ? `${labels.industry[lang]}: ${industry}` : null,
    plan ? `${labels.need[lang]}: ${plan.name[lang]} (${services.map((s) => getService(s)?.name).join(", ")})` : null,
    withSite && draft.site ? `${labels.site[lang]}: ${siteTypes[draft.site].label[lang]}` : null,
    withSite && draft.style ? `${labels.style[lang]}: ${designStyles.find((d) => d.id === draft.style)?.label[lang]}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  const memory = [{ workspace_id: workspaceId, kind: "profile" as const, title: labels.profileTitle[lang], body: profile, source: "customer" as const, created_by: user.id }];
  if (draft.brief) memory.push({ workspace_id: workspaceId, kind: "profile", title: labels.briefTitle[lang], body: draft.brief, source: "customer", created_by: user.id });
  const mem = await supabase.from("brand_memory").insert(memory);
  if (mem.error) return { ok: false, error: "generic" };

  return { ok: true, workspaceId };
}
