import type { Metadata } from "next";
import { CallList } from "@/components/internal/CallList";
import { CallSummary } from "@/components/internal/CallSummary";
import { CloserQueue } from "@/components/internal/CloserQueue";
import { CustomerAccess } from "@/components/internal/CustomerAccess";
import { InternalShell } from "@/components/internal/InternalShell";
import { TeamManager } from "@/components/internal/TeamManager";
import { TeamNumbers } from "@/components/internal/TeamNumbers";
import {
  previewBoard,
  previewBrands,
  previewClosers,
  previewIds,
  previewLogs,
  previewMe,
  previewMembers,
  previewNames,
  previewPlaces,
  previewQueue,
  previewSummary,
  previewTeam,
  previewToday,
} from "@/lib/internal/calls/preview";

export const metadata: Metadata = { title: "Call list preview · Sandy Labs", robots: { index: false, follow: false } };

/**
 * The call team's pages with made-up places and people (behind the Studio lock, proxy.ts):
 * nothing is fetched from Google and nothing is saved. `?view=` queue, summary or team.
 */
export default async function CallListPreview({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const shell = (role: "manager" | "caller" | "closer", current: "list" | "queue" | "numbers" | "team" | "customers", me: string, children: React.ReactNode) => (
    <InternalShell role={role} current={current} me={me} board={previewBoard()} preview={{ today: previewBoard(), week: previewBoard("week") }}>
      {children}
    </InternalShell>
  );
  return (
    <div className="min-h-dvh bg-ivory text-ink">
      <p className="bg-ink px-4 py-2 text-center text-[0.85rem] text-cream">Preview: made-up places and people, nothing is fetched or saved.</p>
      {view === "summary" ? (
        shell("manager", "numbers", previewMe, <>
          <TeamNumbers logs={previewLogs} team={previewTeam} manager me={previewMe} />
          <CallSummary {...previewSummary} />
        </>)
      ) : view === "queue" ? (
        shell("closer", "queue", previewIds.deniz, <>
          <CloserQueue items={previewQueue} names={previewNames} manager={false} preview={previewPlaces} />
        </>)
      ) : view === "customers" ? (
        shell("manager", "customers", previewMe, <>
          <CustomerAccess brands={previewBrands()} preview />
        </>)
      ) : view === "team" ? (
        shell("manager", "team", previewMe, <>
          <TeamManager members={previewMembers} me={previewMe} />
        </>)
      ) : (
        shell("caller", "list", previewIds.ayse, <>
          <CallList preview={previewToday} closers={previewClosers} />
        </>)
      )}
    </div>
  );
}
