import type { Metadata } from "next";
import { CallList } from "@/components/internal/CallList";
import { CallSummary } from "@/components/internal/CallSummary";
import { CloserQueue } from "@/components/internal/CloserQueue";
import { InternalNav } from "@/components/internal/InternalNav";
import { TeamManager } from "@/components/internal/TeamManager";
import { TeamNumbers } from "@/components/internal/TeamNumbers";
import {
  previewClosers,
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
  return (
    <div className="min-h-dvh bg-ivory text-ink">
      <p className="bg-ink px-4 py-2 text-center text-[0.85rem] text-cream">Preview: made-up places and people, nothing is fetched or saved.</p>
      {view === "summary" ? (
        <>
          <InternalNav role="manager" current="numbers" />
          <TeamNumbers logs={previewLogs} team={previewTeam} manager me={previewMe} />
          <CallSummary {...previewSummary} />
        </>
      ) : view === "queue" ? (
        <>
          <InternalNav role="closer" current="queue" />
          <CloserQueue items={previewQueue} names={previewNames} manager={false} preview={previewPlaces} />
        </>
      ) : view === "team" ? (
        <>
          <InternalNav role="manager" current="team" />
          <TeamManager members={previewMembers} me={previewMe} />
        </>
      ) : (
        <>
          <InternalNav role="caller" current="list" />
          <CallList preview={previewToday} closers={previewClosers} />
        </>
      )}
    </div>
  );
}
