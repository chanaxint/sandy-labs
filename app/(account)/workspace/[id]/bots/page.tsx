import { WorkspaceBots } from "@/components/bots/WorkspaceBots";
import { engineConfigured, listBotInstalls } from "@/lib/data/bots";
import { pageMember } from "@/lib/data/page";

/**
 * Bots: the brand's business bots, each on its way (set up → connect → try → live) as it
 * really stands (db/migrations/0004); the other bots to add; setups left on this device.
 */
export default async function BotsPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const installs = await listBotInstalls(ctx);
  return (
    <WorkspaceBots
      workspaceId={ctx.workspaceId}
      engine={engineConfigured()}
      installs={installs.map((i) => ({
        bot: i.bot,
        status: i.status,
        pending: i.engine_revision !== null && i.engine_revision < i.revision,
        updatedAt: i.updated_at,
      }))}
    />
  );
}
