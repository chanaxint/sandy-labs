import type { NextRequest } from "next/server";
import { guarded } from "@/lib/account/guard";
import { invoicesExport } from "@/lib/data/botDocuments";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** The read invoices as a CSV for Excel (`?lang=tr|en`). Only invoices really read; 400 when none. */
export const GET = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; bot: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const { id, bot } = await params;
  if (bot !== "invoices") return fail("invalid");
  if (!(await sessionContext())) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  const lang = request.nextUrl.searchParams.get("lang") === "tr" ? "tr" : "en";
  const csv = await invoicesExport(ctx, lang);
  if (!csv) return fail("invalid");
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${lang === "tr" ? "faturalar" : "invoices"}-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
});
