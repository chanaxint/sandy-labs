import "server-only";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { memberContext, type MemberContext } from "./context";

/**
 * For a workspace page: null while accounts aren't connected (the layout shows that
 * state), the member's context otherwise; not a member (or no such workspace) is a 404.
 */
export async function pageMember(params: Promise<{ id: string }>): Promise<MemberContext | null> {
  if (!isSupabaseConfigured()) return null;
  const ctx = await memberContext((await params).id);
  if (!ctx) notFound();
  return ctx;
}
