import { DeliverablesList } from "@/components/account/DeliverablesList";
import { pageMember } from "@/lib/data/page";
import { getDeliverables } from "@/lib/data/views";

/** Deliverables: the work the customer approved, newest first. */
export default async function DeliverablesPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const deliverables = await getDeliverables(ctx);
  return <DeliverablesList deliverables={deliverables} withHeader />;
}
