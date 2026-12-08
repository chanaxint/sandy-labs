import type { ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { NotConnected } from "@/components/account/NotConnected";
import { T } from "@/components/account/T";
import { WorkspaceTabs } from "@/components/account/WorkspaceTabs";
import { workspaceCopy } from "@/lib/account/copy";
import { sectorLabel } from "@/lib/account/labels";
import { servicesWithAccess } from "@/lib/data/access";
import { memberContext, sessionContext } from "@/lib/data/context";
import { workspaceSignals } from "@/lib/data/views";
import { getWorkspace } from "@/lib/data/workspaces";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * A brand workspace: its name and industry, its sections (overview, assistant, approvals,
 * tasks, deliverables, memory, files, plan) and its four teams. Members only: anyone else gets a 404 (the workspace's existence
 * isn't revealed).
 */
export default async function WorkspaceLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <NotConnected />;
  const { id } = await params;
  if (!(await sessionContext())) redirect(`/auth/sign-in?next=${encodeURIComponent(`/workspace/${id}`)}`);
  const ws = await getWorkspace(id);
  if (!ws) notFound();
  const sector = sectorLabel(ws.workspace.sector);
  const ctx = await memberContext(id);
  const signals = ctx ? await workspaceSignals(ctx.supabase, [ctx.workspaceId]) : null;
  const approvals = signals?.get(ws.workspace.id)?.approvals ?? 0;

  return (
    <div className="mx-auto w-full max-w-[80rem] px-4 pt-[clamp(2.5rem,6vw,4.5rem)] pb-[clamp(4rem,9vw,7rem)] sm:px-6 md:px-10">
      <p className="eyebrow flex flex-wrap items-center gap-3">
        <Link href="/dashboard" className="text-link">
          <T c={workspaceCopy.allBrands} />
        </Link>
        <span aria-hidden>·</span>
        <span>
          <T c={workspaceCopy.eyebrow} />
        </span>
      </p>
      <h1 className="display-2 mt-5">{ws.workspace.brand_name ?? <T c={workspaceCopy.unnamed} />}</h1>
      {sector ? (
        <p className="mt-3 text-[1.05rem] text-stone">
          <T c={sector} />
        </p>
      ) : null}
      <div className="mt-8 md:mt-10">
        <WorkspaceTabs id={ws.workspace.id} openServices={servicesWithAccess(ws.subscription)} approvals={approvals} />
      </div>
      <div className="pt-10 md:pt-14">{children}</div>
    </div>
  );
}
