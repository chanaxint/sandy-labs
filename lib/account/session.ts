"use client";

/**
 * Whether the visitor is signed in, for the site's headers (account links). One fetch of
 * GET /api/account/session per page load, shared by every component that asks; nothing is
 * fetched while accounts aren't configured (the public Supabase settings are missing), and
 * then the headers show no account link at all. Client only.
 */
import { useSyncExternalStore } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** null: not known yet (or accounts aren't connected: nothing to show either way). */
export type AccountSession = { signedIn: boolean } | null;

let state: AccountSession = null;
let requested = false;
const listeners = new Set<() => void>();

function load() {
  if (requested || !isSupabaseConfigured()) return;
  requested = true;
  fetch("/api/account/session", { cache: "no-store", credentials: "same-origin" })
    .then((r) => (r.ok ? (r.json() as Promise<{ configured?: boolean; signedIn?: boolean }>) : null))
    .then((b) => {
      // Not configured on the server: the same as unknown, no links.
      state = b?.configured ? { signedIn: Boolean(b.signedIn) } : null;
    })
    .catch(() => {
      state = null;
    })
    .finally(() => {
      for (const l of listeners) l();
    });
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  load();
  return () => void listeners.delete(fn);
}

export function useAccountSession(): AccountSession {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
}

/** The account links for a header: what to show, or nothing (not configured / not known yet). */
export function accountLinks(session: AccountSession): { href: string; key: "signIn" | "signUp" | "dashboardLink" }[] {
  if (!session) return [];
  if (session.signedIn) return [{ href: "/dashboard", key: "dashboardLink" }];
  return [
    { href: "/auth/sign-in", key: "signIn" },
    { href: "/auth/sign-up", key: "signUp" },
  ];
}
