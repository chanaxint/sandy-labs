import { AssistantPanel } from "@/components/account/AssistantPanel";
import { pageMember } from "@/lib/data/page";
import { getAssistantView } from "@/lib/data/views";

/** Assistant: brief the brand's team, read the thread, approve or reject proposals. */
export default async function AssistantPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const { messages, proposals } = await getAssistantView(ctx);
  return (
    <AssistantPanel
      workspaceId={ctx.workspaceId}
      messages={messages.map(({ id, role, content, created_at }) => ({ id, role, content, created_at }))}
      proposals={proposals}
    />
  );
}
