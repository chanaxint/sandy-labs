import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallList } from "@/components/internal/CallList";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Calls · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The owner's daily call list (docs/call-list.md). Staff only: anyone else gets "not found". */
export default async function CallsPage() {
  if (!isSupabaseConfigured() || !(await staffContext())) notFound();
  return <CallList />;
}
