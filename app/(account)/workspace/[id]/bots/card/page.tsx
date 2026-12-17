import { CardUpdate } from "@/components/billing/CardUpdate";
import { iyzicoConfigured, iyzicoSandbox } from "@/lib/billing/iyzico";
import { getBotSubscription } from "@/lib/data/billing";
import { pageMember } from "@/lib/data/page";

/**
 * Changing the card a bot subscription is charged to: iyzico's card-update form on this page
 * (its script is allowed here only: next.config.ts). Owners only, and only for a paid
 * subscription iyzico holds.
 */
export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const sub = await getBotSubscription(ctx);
  const can = iyzicoConfigured() && sub?.provider === "iyzico" && Boolean(sub.provider_ref) && ["pending", "active", "past_due"].includes(sub?.status ?? "");
  return <CardUpdate workspaceId={ctx.workspaceId} can={can} owner={ctx.role === "owner"} sandbox={iyzicoSandbox()} />;
}
