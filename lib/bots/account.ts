/**
 * The browser's side of saving bot setups to an account (app/api/workspaces/[id]/bots,
 * app/api/account/workspaces). Client only; every answer is checked again on the server.
 */
import type { Answers } from "@/lib/bots/setup/types";
import type { BotInstallStatus } from "@/lib/db/types";

export type MyBrand = { id: string; name: string | null };
export type SavedBotResult = { bot: string; status: BotInstallStatus; complete: boolean; missing: string[]; wrong: string[]; engine: string };
type Fail = { ok: false; error: string };

async function call<T>(url: string, init?: RequestInit): Promise<({ ok: true } & T) | Fail> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
    const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (res.ok && body) return { ok: true, ...body };
    return { ok: false, error: res.status === 429 ? "rate_limited" : (body?.error ?? "generic") };
  } catch {
    return { ok: false, error: "generic" };
  }
}

export const myBrands = () => call<{ workspaces: MyBrand[] }>("/api/account/workspaces");

export const newBrand = (name: string, sector: string | null) =>
  call<{ id: string }>("/api/account/workspaces", { method: "POST", body: JSON.stringify({ brandName: name, needsName: false, sector }) });

export const saveBots = (workspaceId: string, setups: { bot: string; answers: Answers }[], lang: "en" | "tr") =>
  call<{ bots: SavedBotResult[] }>(`/api/workspaces/${encodeURIComponent(workspaceId)}/bots`, { method: "POST", body: JSON.stringify({ setups, lang }) });

export const brandBots = (workspaceId: string) =>
  call<{ bots: { bot: string; status: BotInstallStatus; answers: Answers }[] }>(`/api/workspaces/${encodeURIComponent(workspaceId)}/bots`);
