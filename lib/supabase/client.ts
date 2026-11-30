"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/db/types";
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from "./env";

/** Supabase in the browser (the visitor's own session; RLS applies). Null while not configured. */
export function createClient() {
  if (!isSupabaseConfigured()) return null;
  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}
