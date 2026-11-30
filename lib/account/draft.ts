/**
 * The start-flow draft (lib/site/start.ts) once it has been saved to an account: a small
 * marker kept next to it on this device, so the dashboard and the start flow's summary
 * don't offer to save the same answers twice. The draft itself is left as it is (it is
 * the visitor's), and editing it makes it new again. Client only.
 */
import type { StartDraft } from "@/lib/site/start";

const importedKey = "sandy-start-imported";

/** The answers themselves, without when they were saved (the flow re-saves as it opens). */
export function draftFingerprint(d: StartDraft): string {
  return JSON.stringify([d.brand.name.trim(), d.brand.needsName, d.sector, d.sectorOther.trim(), d.choice, d.site, d.style, d.brief.trim()]);
}

/** Whether the draft has anything worth saving. */
export function draftHasContent(d: StartDraft): boolean {
  return Boolean(d.brand.name.trim() || d.brand.needsName || d.choice || d.brief.trim());
}

/** The workspace these exact answers were saved to, if they were. */
export function importedWorkspace(d: StartDraft): string | null {
  try {
    const raw = window.localStorage.getItem(importedKey);
    if (!raw) return null;
    const m = JSON.parse(raw) as { fp?: string; workspaceId?: string };
    return m.fp === draftFingerprint(d) && typeof m.workspaceId === "string" ? m.workspaceId : null;
  } catch {
    return null;
  }
}

export function markImported(d: StartDraft, workspaceId: string) {
  try {
    window.localStorage.setItem(importedKey, JSON.stringify({ fp: draftFingerprint(d), workspaceId }));
  } catch {
    // Not remembered: the offer may show again; saving twice makes a second workspace.
  }
}

/** Sends the draft to the account (POST /api/start-draft). */
export async function saveDraftToAccount(d: StartDraft, lang: "en" | "tr"): Promise<{ ok: true; workspaceId: string } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/start-draft", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ draft: d, lang }),
    });
    const body = (await res.json().catch(() => null)) as { workspaceId?: string; error?: string } | null;
    if (res.ok && body?.workspaceId) {
      markImported(d, body.workspaceId);
      return { ok: true, workspaceId: body.workspaceId };
    }
    return { ok: false, error: body?.error ?? "generic" };
  } catch {
    return { ok: false, error: "generic" };
  }
}
