import "server-only";
import { trialEndingEmail } from "@/lib/billing/trialEmail";
import { emailFrom, emailSender } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";
import { forSale } from "./billing";

/** How long before the end the reminder goes (the sweep runs once a day). */
const ahead = 36 * 3600_000;

/**
 * The daily sweep's trial-ending e-mails: one per subscription (claimed in the database first,
 * `claim_trial_reminder`, 0007), to the brand's owners, in their language. If it could not go,
 * the claim is released so tomorrow's sweep tries again. Returns how many were sent.
 */
export async function sendTrialReminders(now = Date.now()): Promise<number> {
  const admin = createAdminClient();
  const sender = emailSender();
  if (!admin || !sender) return 0;
  const { data: subs, error } = await admin
    .from("bot_subscriptions")
    .select("id, workspace_id, offer, trial_ends_at")
    .eq("status", "trialing")
    .is("trial_reminded_at", null)
    .gt("trial_ends_at", new Date(now).toISOString())
    .lte("trial_ends_at", new Date(now + ahead).toISOString())
    .limit(200);
  if (error) throw new Error("Could not read trials");
  let sent = 0;
  for (const sub of subs ?? []) {
    if (!sub.trial_ends_at) continue;
    const { data: owners } = await admin.from("memberships").select("user_id").eq("workspace_id", sub.workspace_id).eq("role", "owner");
    const people: { email: string; lang: "en" | "tr" }[] = [];
    for (const o of owners ?? []) {
      const { data: user } = await admin.auth.admin.getUserById(o.user_id);
      const email = user?.user?.email;
      if (!email) continue;
      const { data: profile } = await admin.from("profiles").select("locale").eq("id", o.user_id).maybeSingle();
      people.push({ email, lang: profile?.locale === "en" ? "en" : "tr" });
    }
    if (!people.length) continue;
    const { data: claimed } = await admin.rpc("claim_trial_reminder", { p_subscription: sub.id });
    if (claimed !== true) continue;
    const { data: ws } = await admin.from("workspaces").select("brand_name").eq("id", sub.workspace_id).maybeSingle();
    let ok = true;
    for (const p of people) {
      const mail = trialEndingEmail({
        brand: ws?.brand_name ?? null,
        endsAt: sub.trial_ends_at,
        lang: p.lang,
        botsUrl: `${siteUrl()}/workspace/${sub.workspace_id}/bots`,
        contactUrl: `${siteUrl()}/contact`,
        canSubscribe: forSale(sub.offer),
      });
      const res = await sender.send({ from: emailFrom(), to: [p.email], subject: mail.subject, text: mail.text });
      ok &&= res.ok;
    }
    if (ok) sent += 1;
    else await admin.rpc("release_trial_reminder", { p_subscription: sub.id });
  }
  return sent;
}
