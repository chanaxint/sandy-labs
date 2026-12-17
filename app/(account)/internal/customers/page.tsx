import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomerAccess } from "@/components/internal/CustomerAccess";
import { InternalShell } from "@/components/internal/InternalShell";
import { loadBoard } from "@/lib/internal/calls/boardServer";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Customers · Sandy Labs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Every brand and its bots opened by hand, for the manager only (migration 0014). */
export default async function CustomersPage() {
  if (!isSupabaseConfigured()) notFound();
  const staff = await staffContext();
  if (!staff || staff.role !== "manager") notFound();
  const [{ data }, board] = await Promise.all([staff.supabase.rpc("bot_access_brands"), loadBoard(staff)]);
  return (
    <InternalShell role="manager" current="customers" me={staff.user.id} board={board}>
      <CustomerAccess brands={data ?? []} />
    </InternalShell>
  );
}
