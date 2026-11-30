/**
 * Names for what the database stores as ids (a plan, an industry), in both languages.
 * Client-safe: the offer comes from lib/ecosystem, the industries from lib/site/create.ts.
 */
import { workspaceCopy } from "@/lib/account/copy";
import { bundles, type PlanId } from "@/lib/ecosystem/plans";
import { getService } from "@/lib/ecosystem/services";
import type { Localized } from "@/lib/i18n/types";
import { sectors } from "@/lib/site/create";

export function planLabel(planId: PlanId | "custom"): Localized {
  if (planId === "custom") return workspaceCopy.overview.custom;
  const bundle = bundles.find((b) => b.id === planId);
  if (bundle) return bundle.name;
  const name = getService(planId)?.name ?? planId;
  return { en: name, tr: name };
}

/** A known industry's name, or what the customer wrote ("other"). */
export function sectorLabel(sector: string | null): Localized | null {
  if (!sector) return null;
  const known = sectors.find((s) => s.id === sector && s.id !== "other");
  return known ? known.label : { en: sector, tr: sector };
}
