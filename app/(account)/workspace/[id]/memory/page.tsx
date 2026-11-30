import { MemoryBoard } from "@/components/account/MemoryBoard";
import { pageMember } from "@/lib/data/page";
import { getMemory } from "@/lib/data/views";

/** Memory: the brand's strategy, voice, audience, decisions and notes. */
export default async function MemoryPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const entries = await getMemory(ctx);
  return (
    <MemoryBoard
      workspaceId={ctx.workspaceId}
      entries={entries.map(({ id, kind, title, body, source, approved_at, created_at }) => ({ id, kind, title, body, source, approved_at, created_at }))}
    />
  );
}
