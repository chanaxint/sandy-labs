import { Subscribe } from "@/components/billing/Subscribe";
import { offerById } from "@/lib/billing/catalog";
import { iyzicoSandbox } from "@/lib/billing/iyzico";
import { forSale } from "@/lib/data/billing";
import { pageMember } from "@/lib/data/page";

/**
 * Subscribing to a bot package: the billing details iyzico needs, then iyzico's own card form
 * on this page (its script is allowed here only: next.config.ts). Offered only when the package
 * has a price and payments are open; otherwise the page says so.
 */
export default async function SubscribePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ offer?: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const offer = offerById((await searchParams).offer ?? "");
  return (
    <Subscribe
      workspaceId={ctx.workspaceId}
      offer={offer ? { id: offer.id, name: offer.name, price: offer.price } : null}
      open={offer ? forSale(offer.id) : false}
      sandbox={iyzicoSandbox()}
    />
  );
}
