import { ApprovalsPanel } from "@/components/account/ApprovalsPanel";
import { pageMember } from "@/lib/data/page";
import { listProposals } from "@/lib/data/views";

/** Approvals: every team's proposals awaiting the customer's word, with the steps they'd take themselves. */
export default async function ApprovalsPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const proposals = await listProposals(ctx);
  return <ApprovalsPanel workspaceId={ctx.workspaceId} proposals={proposals} />;
}
