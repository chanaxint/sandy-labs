import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreateWorkspaceForm } from "@/components/account/CreateWorkspaceForm";
import { DraftImport } from "@/components/account/DraftImport";
import { NotConnected } from "@/components/account/NotConnected";
import { T } from "@/components/account/T";
import { WorkspaceCard } from "@/components/account/WorkspaceCard";
import { dashboardCopy, myAccountCopy } from "@/lib/account/copy";
import { param, type SearchParams } from "@/lib/account/params";
import { servicesWithAccess } from "@/lib/data/access";
import { sessionContext } from "@/lib/data/context";
import { workspaceSignals } from "@/lib/data/views";
import { getMyWorkspaces } from "@/lib/data/workspaces";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Your brands · Sandy Labs" };

/** The customer's brand workspaces, a new one, and their saved start-flow answers. */
export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  if (!isSupabaseConfigured()) return <NotConnected />;
  const session = await sessionContext();
  if (!session) redirect("/auth/sign-in?next=/dashboard");
  const [mine, staff] = await Promise.all([getMyWorkspaces(), staffContext()]);
  const workspaces = mine ?? [];
  // The call team (docs/call-list.md): callers and closers with no brand of their own go straight to their list.
  if (staff && staff.role !== "manager" && workspaces.length === 0) redirect("/internal/calls");
  // Only ids of workspaces the visitor is a member of (and RLS again in the query).
  const signals = await workspaceSignals(
    session.supabase,
    workspaces.map((w) => w.workspace.id),
  );
  const highlightImport = (await param(searchParams, "import")) === "1";
  const c = dashboardCopy;

  return (
    <div className="mx-auto w-full max-w-[80rem] px-4 py-[clamp(3.5rem,8vw,6.5rem)] sm:px-6 md:px-10">
      {staff ? (
        <p className="mb-8">
          <Link href="/internal/calls" className="text-link" data-to-calls>
            <T c={{ en: "Open the call list", tr: "Arama listesini aç" }} />
          </Link>
        </p>
      ) : null}
      <header className="grid gap-6 md:grid-cols-12 md:items-end">
        <div className="md:col-span-8">
          <p className="eyebrow">
            <T c={c.eyebrow} />
          </p>
          <h1 className="display-2 mt-5">
            <T c={c.title} />
          </h1>
          <p className="lede mt-6 max-w-[40rem]">
            <T c={c.lede} />
          </p>
        </div>
        {session.user.email ? (
          <p className="text-[0.9rem] text-stone md:col-span-4 md:text-right">
            <T c={c.signedInAs} /> <span className="text-ink">{session.user.email}</span>
            <br />
            <Link href="/account" className="text-link mt-2 inline-block">
              <T c={myAccountCopy.link} />
            </Link>
          </p>
        ) : null}
      </header>

      <div className="mt-12 md:mt-16">
        <DraftImport highlight={highlightImport} />
      </div>

      <section aria-labelledby="brands-title" className="mt-12 md:mt-16">
        <h2 id="brands-title" className="sr-only">
          <T c={c.eyebrow} />
        </h2>
        {workspaces.length ? (
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map(({ workspace, subscription }) => (
              <li key={workspace.id}>
                <WorkspaceCard
                  workspace={workspace}
                  subscription={subscription}
                  openServices={servicesWithAccess(subscription)}
                  approvals={signals.get(workspace.id)?.approvals ?? 0}
                  failed={signals.get(workspace.id)?.failed ?? 0}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="max-w-[36rem] border-t border-line pt-6 leading-relaxed text-stone">
            <T c={c.empty} />
          </p>
        )}
      </section>

      <section aria-labelledby="create-workspace-title" className="mt-16 grid gap-8 border-t border-line pt-12 md:mt-24 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="eyebrow">
            <T c={c.create.eyebrow} />
          </p>
          <h2 id="create-workspace-title" className="display-3 mt-4">
            <T c={c.create.title} />
          </h2>
        </div>
        <div className="md:col-span-6 md:col-start-7">
          <CreateWorkspaceForm />
        </div>
      </section>
    </div>
  );
}
