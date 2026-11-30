import { FilesPanel } from "@/components/account/FilesPanel";
import { listFiles } from "@/lib/data/files";
import { pageMember } from "@/lib/data/page";

/** Files: the brand's private files (links signed for two minutes, so the page is never cached). */
export const dynamic = "force-dynamic";

export default async function FilesPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const files = await listFiles(ctx);
  return (
    <FilesPanel
      workspaceId={ctx.workspaceId}
      files={files.map((f) => ({
        id: f.id,
        // The stored name, without the workspace folder and the uuid prefix.
        name: f.storage_path.split("/").pop()!.replace(/^[0-9a-f-]{36}-/, ""),
        label: f.label,
        bytes: f.bytes,
        created_at: f.created_at,
        url: f.url,
      }))}
    />
  );
}
