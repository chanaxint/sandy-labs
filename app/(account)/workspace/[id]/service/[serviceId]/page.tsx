import { notFound } from "next/navigation";
import { ServiceWorkspace, type ServiceAccess } from "@/components/account/ServiceWorkspace";
import { pendingAccess, servicesWithAccess } from "@/lib/data/access";
import { pageMember } from "@/lib/data/page";
import { getDeliverables, getTasks, listProposals } from "@/lib/data/views";
import { currentSubscription } from "@/lib/data/workspaces";
import { getService } from "@/lib/ecosystem/services";

/**
 * One team of the brand (presence, sites, reach, flow): what it does (lib/ecosystem), its
 * tasks, proposals and approved deliverables, a brief box that goes through Sandy, and
 * whether the brand's plan opens it (servicesWithAccess: never assumed).
 */
export default async function ServiceWorkspacePage({ params }: { params: Promise<{ id: string; serviceId: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const service = getService((await params).serviceId);
  if (!service) notFound();

  const [sub, tasks, proposals, deliverables] = await Promise.all([
    currentSubscription(ctx.supabase, ctx.workspaceId),
    getTasks(ctx),
    listProposals(ctx, service.id),
    getDeliverables(ctx, service.id),
  ]);
  const open = servicesWithAccess(sub).includes(service.id);
  const access: ServiceAccess = !open ? (sub?.status === "pending" && sub.services.includes(service.id) && pendingAccess() === "none" ? "closed" : "none") : sub?.status === "pending" ? "preview" : "included";

  return (
    <ServiceWorkspace
      workspaceId={ctx.workspaceId}
      serviceId={service.id}
      access={access}
      tasks={tasks
        .filter((t) => t.service_id === service.id)
        .map((t) => ({
          id: t.id,
          service_id: t.service_id,
          goal: t.goal,
          status: t.status,
          created_at: t.created_at,
          steps: t.steps.map(({ id, agent, status, created_at }) => ({ id, agent, status, created_at })),
        }))}
      proposals={proposals}
      deliverables={deliverables}
    />
  );
}
