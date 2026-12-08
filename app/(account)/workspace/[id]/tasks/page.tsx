import { TaskList } from "@/components/account/TaskList";
import { pageMember } from "@/lib/data/page";
import { getTasks } from "@/lib/data/views";

/** Tasks: what the team is working on, step by step; failed ones can be tried again. */
export default async function TasksPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const tasks = await getTasks(ctx);
  return (
    <TaskList
      workspaceId={ctx.workspaceId}
      tasks={tasks.map((t) => ({
        id: t.id,
        service_id: t.service_id,
        goal: t.goal,
        status: t.status,
        created_at: t.created_at,
        steps: t.steps.map(({ id, agent, status, created_at }) => ({ id, agent, status, created_at })),
      }))}
    />
  );
}
