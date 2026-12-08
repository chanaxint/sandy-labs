import "server-only";
import type { SubscriptionRow } from "@/lib/db/types";
import type { ServiceId } from "@/lib/ecosystem/services";

/**
 * Which services a workspace may use. Paid access means a subscription that is active or
 * trialing. During launch (no billing provider yet) a 'pending' subscription opens its
 * services as a preview too, unless SANDY_PENDING_ACCESS is "none". The status itself is
 * only ever set by the server (never from the browser); plan changes keep it 'pending'.
 */
export type PendingAccess = "preview" | "none";

export function pendingAccess(): PendingAccess {
  return process.env.SANDY_PENDING_ACCESS === "none" ? "none" : "preview";
}

export function servicesWithAccess(sub: Pick<SubscriptionRow, "services" | "status"> | null | undefined): ServiceId[] {
  if (!sub) return [];
  if (sub.status === "active" || sub.status === "trialing") return sub.services;
  if (sub.status === "pending" && pendingAccess() !== "none") return sub.services;
  return [];
}
