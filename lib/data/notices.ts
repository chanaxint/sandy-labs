import "server-only";
import { getUsage } from "@/lib/bots/engine";
import { renewalEmail, teamNoticeEmail, usageEmail, usageShare } from "@/lib/billing/noticeEmails";
import { contactRecipients, emailFrom, emailSender } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type Person = { email: string; lang: "en" | "tr" };

/** How early the paid-by-hand reminder goes, and the share of the month that warns. */
const renewalAhead = 3 * 86_400_000;
const warnAt = 80;

async function ownersOf(admin: Admin, workspaceId: string): Promise<Person[]> {
  const { data: owners } = await admin.from("memberships").select("user_id").eq("workspace_id", workspaceId).eq("role", "owner");
  const people: Person[] = [];
  for (const o of owners ?? []) {
    const { data: user } = await admin.auth.admin.getUserById(o.user_id);
    const email = user?.user?.email;
    if (!email) continue;
    const { data: profile } = await admin.from("profiles").select("locale").eq("id", o.user_id).maybeSingle();
    people.push({ email, lang: profile?.locale === "en" ? "en" : "tr" });
  }
  return people;
}

/**
 * Sends one notice: claimed first (0015), the brand's owners in their language and the team in
 * Turkish; released when no e-mail went, so the next sweep tries again. True when it went.
 */
async function notify(
  admin: Admin,
  sender: NonNullable<ReturnType<typeof emailSender>>,
  workspaceId: string,
  kind: "usage80" | "renewal",
  period: string,
  build: (p: Person, brand: string | null) => { subject: string; text: string },
  team: (brand: string | null, owner: string | null) => { subject: string; text: string },
): Promise<boolean> {
  const people = await ownersOf(admin, workspaceId);
  if (!people.length) return false;
  const { data: claimed } = await admin.rpc("claim_bot_notice", { p_workspace: workspaceId, p_kind: kind, p_period: period });
  if (claimed !== true) return false;
  const { data: ws } = await admin.from("workspaces").select("brand_name").eq("id", workspaceId).maybeSingle();
  const brand = ws?.brand_name ?? null;
  let ok = true;
  for (const p of people) {
    const mail = build(p, brand);
    const res = await sender.send({ from: emailFrom(), to: [p.email], subject: mail.subject, text: mail.text });
    ok &&= res.ok;
  }
  if (!ok) {
    await admin.rpc("release_bot_notice", { p_workspace: workspaceId, p_kind: kind, p_period: period });
    return false;
  }
  const to = contactRecipients();
  if (to.length) {
    const mail = team(brand, people[0]?.email ?? null);
    await sender.send({ from: emailFrom(), to, subject: mail.subject, text: mail.text });
  }
  return true;
}

/**
 * The month's limit nearly used: for each brand with running bots, the engine's count of its
 * month (through any of its installs); at 80% or more, once a month. Returns how many went.
 */
export async function sendUsageWarnings(workspaceIds: readonly string[]): Promise<number> {
  const admin = createAdminClient();
  const sender = emailSender();
  if (!admin || !sender) return 0;
  let sent = 0;
  for (const ws of workspaceIds) {
    const { data: installs } = await admin
      .from("bot_installs")
      .select("id, workspace_id, bot, revision, engine_revision")
      .eq("workspace_id", ws)
      .in("status", ["testing", "live", "paused"])
      .limit(20);
    const install = (installs ?? []).find((i) => i.engine_revision === i.revision);
    if (!install) continue;
    const usage = await getUsage(install);
    if (!usage) continue;
    const percent = usageShare(usage);
    if (percent < warnAt) continue;
    const went = await notify(
      admin, sender, ws, "usage80", usage.month,
      (p, brand) => usageEmail({ brand, lang: p.lang, percent, botsUrl: `${siteUrl()}/workspace/${ws}/bots`, contactUrl: `${siteUrl()}/contact` }),
      (brand, owner) => teamNoticeEmail("usage80", { brand, owner, percent, customersUrl: `${siteUrl()}/internal/customers` }),
    );
    if (went) sent += 1;
  }
  return sent;
}

/** Plans paid by hand that end within three days: the customer and the team, once per end. */
export async function sendRenewalReminders(now = Date.now()): Promise<number> {
  const admin = createAdminClient();
  const sender = emailSender();
  if (!admin || !sender) return 0;
  const { data: subs, error } = await admin
    .from("bot_subscriptions")
    .select("workspace_id, current_period_end")
    .eq("provider", "manual")
    .eq("status", "active")
    .gt("current_period_end", new Date(now).toISOString())
    .lte("current_period_end", new Date(now + renewalAhead).toISOString())
    .limit(200);
  if (error) throw new Error("Could not read plans paid by hand");
  let sent = 0;
  for (const sub of subs ?? []) {
    const until = sub.current_period_end;
    if (!until) continue;
    const period = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(until));
    const went = await notify(
      admin, sender, sub.workspace_id, "renewal", period,
      (p, brand) => renewalEmail({ brand, lang: p.lang, until, botsUrl: `${siteUrl()}/workspace/${sub.workspace_id}/bots`, contactUrl: `${siteUrl()}/contact` }),
      (brand, owner) => teamNoticeEmail("renewal", { brand, owner, until, customersUrl: `${siteUrl()}/internal/customers` }),
    );
    if (went) sent += 1;
  }
  return sent;
}
