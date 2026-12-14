import type { Metadata } from "next";
import { CallList } from "@/components/internal/CallList";
import { CallSummary } from "@/components/internal/CallSummary";
import { previewSummary, previewToday } from "@/lib/internal/calls/preview";

export const metadata: Metadata = { title: "Call list preview · Sandy Labs", robots: { index: false, follow: false } };

/**
 * The call list's look with made-up places (behind the Studio lock, proxy.ts): nothing is
 * fetched from Google and nothing is saved. `?view=summary` shows the weekly summary.
 */
export default async function CallListPreview({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  return (
    <div className="min-h-dvh bg-ivory text-ink">
      <p className="bg-ink px-4 py-2 text-center text-[0.85rem] text-cream">Preview: made-up places, nothing is fetched or saved.</p>
      {view === "summary" ? <CallSummary {...previewSummary} /> : <CallList preview={previewToday} />}
    </div>
  );
}
