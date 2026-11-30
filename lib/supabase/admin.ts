import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";
import { supabaseUrl } from "./env";

/**
 * Supabase with the secret key: bypasses row-level security. Server only, and only for
 * writes the browser must never make itself (workspace creation with its owner
 * membership, agent steps, usage records, subscription status). Every call site must
 * have checked membership first. Null while not configured.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !key) return null;
  return createClient<Database>(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
