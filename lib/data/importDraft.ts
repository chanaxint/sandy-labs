import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { ActionError } from "@/lib/account/copy";
import { bundles, type PlanId } from "@/lib/ecosystem/plans";
import { serviceIds, type ServiceId } from "@/lib/ecosystem/services";
import type { Lang } from "@/lib/i18n/types";
import { designStyles, siteTypes, type DesignStyle, type SiteType } from "@/lib/site/create";
import { sessionContext } from "./context";

const serviceId = z.enum(serviceIds as [ServiceId, ...ServiceId[]]);
const bundleId = z.enum(bundles.map((b) => b.id) as [PlanId, ...PlanId[]]);
const siteType = z.enum(Object.keys(siteTypes) as [SiteType, ...SiteType[]]);
const designStyle = z.enum(designStyles.map((d) => d.id) as [DesignStyle, ...DesignStyle[]]);

/**
 * The start flow's draft as sent from the browser (lib/site/start.ts StartDraft, v1). A
 * first check only: import_start_draft (db/migrations/0003) validates it again and derives
 * the subscription's services itself, whatever the draft says.
 */
export const startDraftSchema = z.object({
  v: z.literal(1),
  savedAt: z.string().max(40),
  brand: z.object({ name: z.string().trim().max(120), needsName: z.boolean() }),
  sector: z.string().max(40).nullable(),
  sectorOther: z.string().trim().max(120),
  choice: z
    .discriminatedUnion("kind", [
      z.object({ kind: z.literal("bundle"), id: bundleId }),
      z.object({ kind: z.literal("single"), id: serviceId }),
      z.object({ kind: z.literal("custom"), services: z.array(serviceId).min(1).max(serviceIds.length) }),
    ])
    .nullable(),
  site: siteType.nullable(),
  style: designStyle.nullable(),
  brief: z.string().trim().max(8000),
  finished: z.boolean(),
});
export type ImportableDraft = z.infer<typeof startDraftSchema>;

/** JSON with object keys sorted, so the same content always hashes the same. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/**
 * The idempotency key of a draft: when it was saved plus a hash of what it says. Sending
 * the same draft twice (double click, two tabs, a retry) gives the same key, so the
 * database returns the first workspace instead of creating another.
 */
export function draftIdempotencyKey(draft: ImportableDraft): string {
  const { finished: _finished, ...content } = draft;
  void _finished;
  const digest = createHash("sha256").update(canonicalJson(content)).digest("hex");
  return `${draft.savedAt.slice(0, 40) || "unsaved"}:${digest}`;
}

/**
 * Saves a start-flow draft to the signed-in visitor's account with one database call
 * (rpc import_start_draft): a new workspace they own, the submission, a pending
 * subscription for the chosen bundle or services (nothing is billed: billing opens at
 * launch), and the answers as the first brand memory (source "customer"), all in one
 * transaction. Repeating the same draft returns the same workspace.
 */
export async function importStartDraft(input: unknown, lang: Lang): Promise<{ ok: true; workspaceId: string } | { ok: false; error: ActionError }> {
  const parsed = startDraftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const draft = parsed.data;
  const session = await sessionContext();
  if (!session) return { ok: false, error: "signed_out" };

  const { data, error } = await session.supabase.rpc("import_start_draft", {
    p_payload: { ...draft, lang },
    p_idempotency_key: draftIdempotencyKey(draft),
  });
  if (error || !data) {
    if (error?.code === "22023") return { ok: false, error: "invalid" };
    if (error?.code === "42501") return { ok: false, error: "signed_out" };
    return { ok: false, error: "generic" };
  }
  return { ok: true, workspaceId: data };
}
