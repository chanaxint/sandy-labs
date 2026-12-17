import "server-only";
import { z } from "zod";
import type { BotInstallRow } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { engineLimits } from "@/lib/billing/limits";
import { limitsAllowedFor } from "@/lib/data/billing";
import { signEngineToken } from "./engineToken";
import { readInbox, type Inbox } from "./inbox";

/**
 * The bot engine (docs/business-bots-platform.md): Sandy Labs' own server that runs the
 * bots, not part of this site. Settings come from:
 *   BOT_ENGINE_URL     its address, e.g. https://bots.example.com (server only)
 *   BOT_ENGINE_SECRET  the shared secret its calls are signed with (32+ characters, server only)
 * Until both are set nothing is sent and the workspace says the bots wait for the engine;
 * a bot is never shown as working unless the engine said so.
 *
 * The call (the engine's contract, to be built on its side):
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/settings
 *   Authorization: Bearer <signed token: workspace, bot, install, revision, action "settings">
 *   { workspace_id, bot, revision, lang, settings, limits: { chat_replies, ai_usd } }   (the plan's month)
 *   → 200 { status: "testing" | "live" | "paused", note? }   (anything else: not taken)
 */

export function engineConfigured(): boolean {
  return Boolean(process.env.BOT_ENGINE_URL && (process.env.BOT_ENGINE_SECRET ?? "").length >= 32);
}

export type EngineResult = { sent: false; reason: "not_configured" | "not_ready" } | { sent: true; taken: boolean };

const timeoutMs = 10_000;

/**
 * Sends one install's current settings to the engine and records its answer for that
 * revision (confirm_bot_engine: a newer save since then makes the answer stale).
 */
export async function sendSettings(install: Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision" | "status" | "settings" | "lang">): Promise<EngineResult> {
  if (!engineConfigured()) return { sent: false, reason: "not_configured" };
  if (install.status === "setup") return { sent: false, reason: "not_ready" };
  const admin = createAdminClient();
  if (!admin) return { sent: false, reason: "not_configured" };
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken(
    { ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "settings" },
    process.env.BOT_ENGINE_SECRET ?? "",
  );
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/settings`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        workspace_id: install.workspace_id,
        bot: install.bot,
        revision: install.revision,
        lang: install.lang,
        settings: install.settings,
        limits: engineLimits(await limitsAllowedFor(install.workspace_id)),
      }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return { sent: true, taken: false };
    const body = (await res.json().catch(() => null)) as { status?: unknown; note?: unknown } | null;
    const status = body?.status;
    if (status !== "testing" && status !== "live" && status !== "paused") return { sent: true, taken: false };
    const note = typeof body?.note === "string" ? body.note.slice(0, 500) : null;
    const { data, error } = await admin.rpc("confirm_bot_engine", { p_install: install.id, p_revision: install.revision, p_status: status, p_note: note });
    return { sent: true, taken: !error && data === true };
  } catch {
    return { sent: true, taken: false };
  }
}

/** How long the engine's link to an uploaded file works (it downloads the file once). */
const fileLinkSeconds = 15 * 60;

/**
 * Hands one uploaded document to the engine:
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/documents
 *   Authorization: Bearer <signed token: …, action "document", doc>
 *   { workspace_id, bot, document_id, revision, file: { url, name, mime_type, bytes, sha256 } }
 *   → 202 (taken: the document becomes "queued"; the result comes back to
 *          POST /api/bots/engine/results, signed by the engine, action "result")
 * Only for a bot the engine already took the settings of (testing, live).
 */
export async function sendDocument(
  install: Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision" | "status" | "engine_revision">,
  doc: { id: string; storage_path: string; file_name: string; mime_type: string; bytes: number; sha256: string },
): Promise<EngineResult> {
  if (!engineConfigured()) return { sent: false, reason: "not_configured" };
  if (install.status !== "testing" && install.status !== "live") return { sent: false, reason: "not_ready" };
  const admin = createAdminClient();
  if (!admin) return { sent: false, reason: "not_configured" };
  const { data: link } = await admin.storage.from("brand-files").createSignedUrl(doc.storage_path, fileLinkSeconds);
  if (!link?.signedUrl) return { sent: true, taken: false };
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken(
    { ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "document", doc: doc.id },
    process.env.BOT_ENGINE_SECRET ?? "",
  );
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/documents`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        workspace_id: install.workspace_id,
        bot: install.bot,
        document_id: doc.id,
        revision: install.revision,
        file: { url: link.signedUrl, name: doc.file_name, mime_type: doc.mime_type, bytes: doc.bytes, sha256: doc.sha256 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (res.status !== 202 && res.status !== 200) return { sent: true, taken: false };
    await admin.rpc("mark_bot_document", { p_document: doc.id, p_status: "queued" });
    return { sent: true, taken: true };
  } catch {
    return { sent: true, taken: false };
  }
}

/** The customer assistant's ways in, as the engine serves them (only https addresses). */
export type AssistantChannels = { widgetSrc: string; chatUrl: string };

const https = (v: unknown): string | null => {
  if (typeof v !== "string" || v.length > 500) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
};

/**
 * Where the customer assistant answers, once the engine runs it (testing, live): the script
 * the customer puts on their website and the direct chat link.
 *   GET {BOT_ENGINE_URL}/v1/installs/{install id}/channels
 *   Authorization: Bearer <signed token: …, action "channels">
 *   → 200 { widget_src: "https://…", chat_url: "https://…" }
 * Null until then (or when the answer isn't in that shape): the page says it isn't ready.
 */
export async function getChannels(install: Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision" | "status">): Promise<AssistantChannels | null> {
  if (!engineConfigured() || install.bot !== "assistant") return null;
  if (install.status !== "testing" && install.status !== "live") return null;
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken(
    { ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "channels" },
    process.env.BOT_ENGINE_SECRET ?? "",
  );
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/channels`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { widget_src?: unknown; chat_url?: unknown } | null;
    const widgetSrc = https(body?.widget_src);
    const chatUrl = https(body?.chat_url);
    return widgetSrc && chatUrl ? { widgetSrc, chatUrl } : null;
  } catch {
    return null;
  }
}

export type EngineUsage = { month: string; aiUsd: number; aiUsdLimit: number; chatReplies: number; chatRepliesLimit: number | null };

/**
 * A brand's month so far against its plan's limits, through any of its installs (the hourly
 * sweep's warning e-mail, lib/data/notices.ts):
 *   GET {BOT_ENGINE_URL}/v1/installs/{install id}/usage   Authorization: Bearer <…, action "usage">
 *   → 200 { month, ai_usd, ai_usd_limit, chat_replies, chat_replies_limit }
 * Null when the engine isn't there or answers otherwise.
 */
export async function getUsage(install: Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision">): Promise<EngineUsage | null> {
  if (!engineConfigured()) return null;
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken(
    { ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "usage" },
    process.env.BOT_ENGINE_SECRET ?? "",
  );
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/usage`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const b = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
    const month = typeof b?.month === "string" && /^\d{4}-\d{2}$/.test(b.month) ? b.month : null;
    const aiUsd = num(b?.ai_usd), aiUsdLimit = num(b?.ai_usd_limit), chatReplies = num(b?.chat_replies);
    if (!month || aiUsd === null || aiUsdLimit === null || chatReplies === null) return null;
    return { month, aiUsd, aiUsdLimit, chatReplies, chatRepliesLimit: num(b?.chat_replies_limit) };
  } catch {
    return null;
  }
}

/**
 * Puts a tried bot to work, or pauses it (the customer's buttons on the Bots tab, and the site
 * pausing bots whose plan ended):
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/test    → 200 { status: "live" }
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/pause   → 200 { status: "paused" }
 *   Authorization: Bearer <signed token: …, action "test" | "pause">
 *   { workspace_id, bot, revision }
 * The engine's answer is recorded for that revision (confirm_bot_engine, keeping the engine's
 * earlier note). Returns the new
 * status, or null when the engine didn't take it.
 */
export async function setEngineState(
  install: Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision" | "engine_note">,
  act: "test" | "pause",
): Promise<"live" | "paused" | null> {
  if (!engineConfigured()) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const want = act === "test" ? "live" : "paused";
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken({ ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act }, process.env.BOT_ENGINE_SECRET ?? "");
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/${act}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        workspace_id: install.workspace_id,
        bot: install.bot,
        revision: install.revision,
        // The plan's monthly limits go with each start, so a changed plan reaches the engine.
        ...(act === "test" ? { limits: engineLimits(await limitsAllowedFor(install.workspace_id)) } : {}),
      }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { status?: unknown } | null;
    if (body?.status !== want) return null;
    const { data, error } = await admin.rpc("confirm_bot_engine", { p_install: install.id, p_revision: install.revision, p_status: want, p_note: install.engine_note });
    return !error && data === true ? want : null;
  } catch {
    return null;
  }
}

type AssistantInstall = Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision">;

/**
 * The customer assistant's inbox (lib/bots/inbox.ts):
 *   GET {BOT_ENGINE_URL}/v1/installs/{install id}/inbox?show=new|all&before=<request id>
 *   Authorization: Bearer <signed token: …, action "inbox">
 *   → 200 { requests: [...], new: <count waiting>, more: <older ones exist> }
 * Null when the engine isn't there or the answer isn't in that shape.
 */
export async function getInbox(install: AssistantInstall, show: "new" | "all", before: number | null): Promise<Inbox | null> {
  if (!engineConfigured() || install.bot !== "assistant") return null;
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken({ ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "inbox" }, process.env.BOT_ENGINE_SECRET ?? "");
  const query = new URLSearchParams({ show, ...(before ? { before: String(before) } : {}) });
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/inbox?${query}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return readInbox(await res.json().catch(() => null));
  } catch {
    return null;
  }
}

/**
 * Marks one request done (or back to new):
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/inbox/{request id}
 *   Authorization: Bearer <signed token: …, action "inbox">
 *   { workspace_id, bot, revision, status: "new" | "done" }   → 200 { id, status }
 * "missing" when the engine has no such request for this assistant.
 */
export async function markInbox(install: AssistantInstall, requestId: number, status: "new" | "done"): Promise<"ok" | "missing" | "failed"> {
  if (!engineConfigured() || install.bot !== "assistant") return "failed";
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken({ ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "inbox" }, process.env.BOT_ENGINE_SECRET ?? "");
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/inbox/${requestId}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ workspace_id: install.workspace_id, bot: install.bot, revision: install.revision, status }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (res.status === 404) return "missing";
    if (!res.ok) return "failed";
    const body = (await res.json().catch(() => null)) as { status?: unknown } | null;
    return body?.status === status ? "ok" : "failed";
  } catch {
    return "failed";
  }
}

const knowledgeAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(6000),
  found: z.boolean(),
  sources: z.array(z.object({ n: z.number().int().min(1).max(50), file: z.string().max(200), part: z.number().int().min(1) }).strict()).max(20),
});
export type KnowledgeAnswer = z.infer<typeof knowledgeAnswerSchema>;
export type AskOutcome = { ok: true; answer: KnowledgeAnswer } | { ok: false; reason: "off" | "not_running" | "ai_off" | "over_limit" | "failed" };

/**
 * A team member's question to the knowledge assistant, answered by the engine from the
 * business's documents only:
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/ask   (action "ask")
 *   { workspace_id, bot, revision, question, lang } → { answer, found, sources: [{ n, file, part }] }
 */
export async function askKnowledge(install: AssistantInstall, question: string, lang: "en" | "tr"): Promise<AskOutcome> {
  if (!engineConfigured() || install.bot !== "knowledge") return { ok: false, reason: "off" };
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken({ ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "ask" }, process.env.BOT_ENGINE_SECRET ?? "");
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/ask`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ workspace_id: install.workspace_id, bot: install.bot, revision: install.revision, question, lang }),
      // The answer is written by a model: up to a minute.
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
    if (res.status === 409) return { ok: false, reason: "not_running" };
    if (res.status === 503) return { ok: false, reason: "ai_off" };
    if (res.status === 429) return { ok: false, reason: "over_limit" };
    if (!res.ok) return { ok: false, reason: "failed" };
    const parsed = knowledgeAnswerSchema.safeParse(await res.json().catch(() => null));
    return parsed.success ? { ok: true, answer: parsed.data } : { ok: false, reason: "failed" };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/**
 * A document removed on the site leaves the engine too (the knowledge assistant's text):
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/forget   (action "forget", doc)
 *   { workspace_id, bot, revision, document_id } → { forgotten: true }
 */
export async function forgetDocument(install: AssistantInstall, documentId: string): Promise<boolean> {
  if (!engineConfigured()) return false;
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken(
    { ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "forget", doc: documentId },
    process.env.BOT_ENGINE_SECRET ?? "",
  );
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/forget`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ workspace_id: install.workspace_id, bot: install.bot, revision: install.revision, document_id: documentId }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * The brand or its account was deleted: everything the engine kept for the install goes
 * (settings, files' results, the assistant's conversations and requests, the knowledge text).
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/remove   (action "remove")
 *   { workspace_id, bot, revision } → { removed: true }   (the same for an install it never had)
 */
export async function removeInstall(install: AssistantInstall): Promise<boolean> {
  if (!engineConfigured()) return false;
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken({ ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "remove" }, process.env.BOT_ENGINE_SECRET ?? "");
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/remove`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ workspace_id: install.workspace_id, bot: install.bot, revision: install.revision }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => null)) as { removed?: unknown } | null;
    return res.ok && body?.removed === true;
  } catch {
    return false;
  }
}
