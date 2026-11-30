/**
 * Supabase settings, from the environment (never from the repo):
 *   NEXT_PUBLIC_SUPABASE_URL              the project URL (public)
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY  the publishable (anon) key (public; RLS applies)
 *   SUPABASE_SECRET_KEY                   the secret / service-role key (server only; bypasses RLS)
 * Until they are set the account features say so plainly ("not connected yet"); nothing
 * pretends to work.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

/** The site's own address, for e-mail links (sign-up confirmation, password reset). */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
