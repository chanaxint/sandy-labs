import "server-only";
import type { ActionError } from "@/lib/account/copy";
import { noLimits, offerById, trialDays, trialLimits, type Limits } from "@/lib/billing/catalog";
import { limitsFor } from "@/lib/billing/limits";
import { billingDetailsSchema } from "@/lib/billing/customer";
import { cancelSubscription, iyzicoConfigured, initCardUpdate, initCheckout, planRefFor, retrieveCheckout, retrieveSubscription, type IyzicoCharge } from "@/lib/billing/iyzico";
import { botsWithAccess, standing } from "@/lib/billing/status";
import { businessBotIds, type BusinessBotId } from "@/lib/bots/ids";
import type { BotSubscriptionRow } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";
import { pendingAccess } from "./access";
import type { MemberContext } from "./context";

/**
 * A brand's subscription to the business bots (db/migrations/0006, docs/billing-iyzico.md):
 * the 7-day free trial (no card), then iyzico's subscription checkout. Reads go through RLS;
 * writes through the server-only functions, after the membership check. Nothing is recorded as
 * paid on the browser's word: the checkout's result and every later change are read back
 * from iyzico's API.
 */

const live = ["trialing", "pending", "active", "past_due", "suspended"] as const;

/** iyzico's reference for a subscription paid through iyzico; null for the trial or one paid by hand. */
const iyzicoRef = (sub: Pick<BotSubscriptionRow, "provider" | "provider_ref"> | null) => (sub?.provider === "iyzico" ? sub.provider_ref : null);
type Fail = { ok: false; error: ActionError };


/** The brand's live subscription, else its latest one. */
export async function getBotSubscription(ctx: MemberContext): Promise<BotSubscriptionRow | null> {
  const { data, error } = await ctx.supabase
    .from("bot_subscriptions")
    .select("*")
    .eq("workspace_id", ctx.workspaceId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) throw new Error("Could not read the subscription");
  const rows = (data ?? []) as BotSubscriptionRow[];
  return rows.find((r) => (live as readonly string[]).includes(r.status)) ?? rows[0] ?? null;
}

/** Whether this person, in this brand, can still start the free trial. */
export async function trialAvailable(ctx: MemberContext): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin.from("billing_trials").select("user_id").or(`user_id.eq.${ctx.user.id},workspace_id.eq.${ctx.workspaceId}`).limit(1);
  return !data?.length;
}

/**
 * The bots that may work for this brand: those its subscription opens; and, while payments
 * aren't open yet (no iyzico keys) and SANDY_PENDING_ACCESS is "preview", every bot.
 */
export async function botsAllowed(ctx: MemberContext): Promise<BusinessBotId[]> {
  if (!iyzicoConfigured() && pendingAccess() === "preview") return [...businessBotIds];
  return botsWithAccess(await getBotSubscription(ctx));
}

/**
 * What this brand's bots may do this month (lib/billing/limits.ts). In the preview (payments
 * not open, every bot allowed) the trial's limits hold, so spend stays bounded.
 */
export async function limitsAllowed(ctx: MemberContext): Promise<Limits> {
  if (!iyzicoConfigured() && pendingAccess() === "preview") return trialLimits;
  return limitsFor(await getBotSubscription(ctx));
}

/** The same for a brand read by the server alone (after a membership check). */
export async function limitsAllowedFor(workspaceId: string): Promise<Limits> {
  if (!iyzicoConfigured() && pendingAccess() === "preview") return trialLimits;
  const admin = createAdminClient();
  if (!admin) return noLimits;
  const { data } = await admin.from("bot_subscriptions").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(5);
  const rows = (data ?? []) as BotSubscriptionRow[];
  return limitsFor(rows.find((r) => (live as readonly string[]).includes(r.status)) ?? rows[0] ?? null);
}

/**
 * The same, for a brand read by the server alone (no member present: iyzico's notification,
 * the hourly sweep). Only after a membership check, or for pausing: it never opens anything.
 */
export async function botsAllowedFor(workspaceId: string): Promise<BusinessBotId[] | null> {
  if (!iyzicoConfigured() && pendingAccess() === "preview") return [...businessBotIds];
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("bot_subscriptions")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) return null;
  const rows = (data ?? []) as BotSubscriptionRow[];
  return botsWithAccess(rows.find((r) => (live as readonly string[]).includes(r.status)) ?? rows[0] ?? null);
}

/** The brand an iyzico subscription belongs to. */
export async function workspaceForRef(ref: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin || !/^[\w-]{1,100}$/.test(ref)) return null;
  const { data } = await admin.from("bot_subscriptions").select("workspace_id").eq("provider_ref", ref).maybeSingle();
  return (data as { workspace_id: string } | null)?.workspace_id ?? null;
}

export async function startTrial(ctx: MemberContext, offerId: string): Promise<{ ok: true; subscription: BotSubscriptionRow } | Fail> {
  const offer = offerById(offerId);
  if (!offer) return { ok: false, error: "invalid" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };
  const { data, error } = await admin.rpc("start_bot_trial", {
    p_user: ctx.user.id,
    p_workspace: ctx.workspaceId,
    p_offer: offer.id,
    p_bots: offer.bots,
    p_days: trialDays,
  });
  if (error || !data) {
    if (error?.code === "22023") return { ok: false, error: "trial_used" };
    if (error?.code === "23505") return { ok: false, error: "already_subscribed" };
    if (error?.code === "42501") return { ok: false, error: "not_member" };
    return { ok: false, error: "generic" };
  }
  return { ok: true, subscription: data as BotSubscriptionRow };
}

/** Whether an offer can be bought now: payments open, its price set, its pricing plan made. */
export function forSale(offerId: string): boolean {
  const offer = offerById(offerId);
  return Boolean(offer?.price && iyzicoConfigured() && planRefFor(offer.id));
}

/**
 * Opens iyzico's checkout form for an offer: the billing details are checked here and go to
 * iyzico only. Returns the form's content (iyzico's script) for the checkout page.
 */
export async function startCheckout(ctx: MemberContext, offerId: string, input: unknown, lang: "tr" | "en"): Promise<{ ok: true; content: string } | Fail> {
  if (!iyzicoConfigured()) return { ok: false, error: "payments_closed" };
  const offer = offerById(offerId);
  if (!offer) return { ok: false, error: "invalid" };
  const planRef = planRefFor(offer.id);
  if (!offer.price || !planRef) return { ok: false, error: "not_for_sale" };
  const details = billingDetailsSchema.safeParse(input);
  if (!details.success || !ctx.user.email) return { ok: false, error: "invalid" };
  const current = await getBotSubscription(ctx);
  if (current?.provider_ref && (live as readonly string[]).includes(current.status)) return { ok: false, error: "already_subscribed" };
  // Canceled but still paid for: a new subscription now would charge twice for the same days.
  if (standing(current).kind === "ending") return { ok: false, error: "already_subscribed" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };

  const form = await initCheckout({
    conversationId: crypto.randomUUID(),
    callbackUrl: `${siteUrl()}/api/billing/iyzico/callback`,
    planRef,
    locale: lang,
    email: ctx.user.email,
    customer: details.data,
  });
  if (!form) return { ok: false, error: "provider" };
  const { error } = await admin.rpc("open_billing_checkout", {
    p_user: ctx.user.id,
    p_workspace: ctx.workspaceId,
    p_offer: offer.id,
    p_bots: offer.bots,
    p_plan_ref: planRef,
    p_token: form.token,
    p_expires_at: form.expiresAt,
  });
  if (error) return { ok: false, error: "generic" };
  return { ok: true, content: form.content };
}

/**
 * iyzico's callback for a checkout form: the subscription is read from iyzico by the token
 * (the posted fields are not believed), checked against the plan we opened it for, recorded.
 * Returns the brand to send the customer back to.
 */
export async function completeCheckout(token: string): Promise<{ ok: boolean; workspaceId: string | null }> {
  const admin = createAdminClient();
  if (!admin || !iyzicoConfigured() || !/^[\w-]{1,200}$/.test(token)) return { ok: false, workspaceId: null };
  const { data: co } = await admin.from("billing_checkouts").select("id, workspace_id, plan_ref, status").eq("token", token).maybeSingle();
  if (!co) return { ok: false, workspaceId: null };
  const sub = await retrieveCheckout(token);
  if (!sub || sub.planRef !== co.plan_ref) {
    if (co.status === "open") await admin.from("billing_checkouts").update({ status: "failed" }).eq("id", co.id).eq("status", "open");
    return { ok: false, workspaceId: co.workspace_id };
  }
  const { error } = await admin.rpc("record_bot_subscription", {
    p_checkout: co.id,
    p_ref: sub.ref,
    p_customer_ref: sub.customerRef,
    p_status: sub.status,
    p_period_end: sub.periodEnd,
  });
  return { ok: !error, workspaceId: co.workspace_id };
}

/** Reads one subscription's state from iyzico and stores it (webhooks, a stale page). */
export async function syncFromIyzico(ref: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin || !iyzicoConfigured()) return false;
  const sub = await retrieveSubscription(ref);
  if (!sub || sub.ref !== ref) return false;
  const { data, error } = await admin.rpc("sync_bot_subscription", { p_ref: ref, p_status: sub.status, p_period_end: sub.periodEnd });
  return !error && data === true;
}

/** A paid subscription not checked with iyzico for an hour is read again (a missed webhook). */
export async function refreshIfStale(sub: BotSubscriptionRow | null): Promise<boolean> {
  const ref = iyzicoRef(sub);
  if (!ref || !(live as readonly string[]).includes(sub!.status)) return false;
  const last = Date.parse(sub!.synced_at ?? "");
  if (Number.isFinite(last) && Date.now() - last < 3600_000) return false;
  return syncFromIyzico(ref);
}

/** Cancels the brand's paid subscription at iyzico (owners only), then stores iyzico's state. */
export async function cancelBotSubscription(ctx: MemberContext): Promise<{ ok: true } | Fail> {
  if (ctx.role !== "owner") return { ok: false, error: "owner_only" };
  if (!iyzicoConfigured()) return { ok: false, error: "payments_closed" };
  const sub = await getBotSubscription(ctx);
  const ref = iyzicoRef(sub);
  if (!ref || !(live as readonly string[]).includes(sub!.status)) return { ok: false, error: "invalid" };
  if (!(await cancelSubscription(ref))) return { ok: false, error: "provider" };
  await syncFromIyzico(ref);
  return { ok: true };
}

/**
 * Opens iyzico's card-update form for the brand's paid subscription (owners only). iyzico sends
 * the customer back to /api/billing/iyzico/card, which reads the subscription again.
 */
export async function startCardUpdate(ctx: MemberContext, lang: "tr" | "en"): Promise<{ ok: true; content: string } | Fail> {
  if (ctx.role !== "owner") return { ok: false, error: "owner_only" };
  if (!iyzicoConfigured()) return { ok: false, error: "payments_closed" };
  const sub = await getBotSubscription(ctx);
  const ref = iyzicoRef(sub);
  if (!ref || !(live as readonly string[]).includes(sub!.status)) return { ok: false, error: "invalid" };
  const content = await initCardUpdate({
    ref,
    conversationId: crypto.randomUUID(),
    callbackUrl: `${siteUrl()}/api/billing/iyzico/card?w=${ctx.workspaceId}`,
    locale: lang,
  });
  if (!content) return { ok: false, error: "provider" };
  return { ok: true, content };
}

/**
 * Back from iyzico's card-update form: the brand's live paid subscription is read again from
 * iyzico (nothing posted is believed). Anyone could call this; all it can do is a re-read.
 */
export async function afterCardUpdate(workspaceId: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin || !iyzicoConfigured()) return false;
  const { data } = await admin
    .from("bot_subscriptions")
    .select("provider_ref, status")
    .eq("workspace_id", workspaceId)
    .in("status", [...live])
    .eq("provider", "iyzico")
    .maybeSingle();
  const ref = (data as { provider_ref: string | null } | null)?.provider_ref;
  return ref ? syncFromIyzico(ref) : false;
}

/** The brand's charges as iyzico lists them (the payment history); null when it can't be read. */
export async function chargeHistory(ctx: MemberContext): Promise<IyzicoCharge[] | null> {
  if (!iyzicoConfigured()) return null;
  const sub = await getBotSubscription(ctx);
  const ref = iyzicoRef(sub);
  if (!ref) return [];
  const fresh = await retrieveSubscription(ref);
  return fresh && fresh.ref === ref ? fresh.charges : null;
}
