"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { saveContactMessage } from "@/lib/data/contact";
import { rateLimit } from "@/lib/data/rateLimit";
import { contactChannels } from "@/lib/contact/config";
import { contactSchema, type ContactField, type ContactInput, type ContactState } from "@/lib/contact/schema";
import { contactRecipients, emailFrom, emailSender } from "@/lib/email";
import { services } from "@/lib/ecosystem/services";

const MAX_BODY = 16 * 1024;
const HOUR = 60 * 60;
const PER_HOUR = 5;

/**
 * The home page's contact form (components/home/ContactForm.tsx).
 *
 * In order: same-site only; the honeypot (a field people never see; a bot that fills it is
 * answered like a person, and nothing is kept); size limits and zod validation; 5 messages per
 * hour per visitor (counted by a hash of the IP address, never the address itself); then the message is
 * stored (lib/data/contact.ts) and an e-mail notification is sent (lib/email). Success is only
 * reported when at least one of the two actually happened; with neither configured the form
 * says that messages can't be received yet.
 */
export async function sendContactMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  const h = await headers();
  if (!sameSite(h)) return { status: "error", error: "forbidden" };

  const channels = contactChannels();
  if (!channels.storage && !channels.email) return { status: "error", error: "not_connected" };

  const raw = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" ? v : undefined;
  };
  const size = [...form.values()].reduce((n, v) => n + (typeof v === "string" ? v.length : MAX_BODY), 0);
  if (size > MAX_BODY) return { status: "error", error: "invalid" };

  // The honeypot: a person never sees or fills it.
  if (raw("website")) return { status: "sent" };

  const parsed = contactSchema.safeParse({
    name: raw("name"),
    email: raw("email"),
    company: raw("company") || undefined,
    topic: raw("topic"),
    message: raw("message"),
    consent: raw("consent"),
    lang: raw("lang"),
  });
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].filter((f): f is ContactField =>
      ["name", "email", "company", "topic", "message", "consent"].includes(f),
    );
    return { status: "error", error: "invalid", fields };
  }

  const ip = clientIp(h);
  if (!(await allowed(ip, channels.storage))) return { status: "error", error: "rate_limited" };

  const input = parsed.data;
  const [stored, emailed] = await Promise.all([store(input, ip, channels.storage), notify(input, channels.email)]);
  if (!stored && !emailed) return { status: "error", error: "failed" };
  return { status: "sent" };
}

/** Server actions are POSTs from this site; Next checks the origin too, this is a second, explicit check. */
function sameSite(h: Headers): boolean {
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin) return h.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function clientIp(h: Headers): string {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

const hashIp = (ip: string) => createHash("sha256").update(`sandy-contact:${ip}`).digest("hex");

/**
 * 5 per hour per visitor. With the database, the shared limiter (lib/data/rateLimit.ts,
 * `true` = allowed; it stores only a keyed hash of the IP). Without it (e-mail only), a
 * per-server-instance memory window over a hash of the IP stands in, so the e-mail channel
 * is never unlimited. Both apply, so a database hiccup (the limiter then allows) still
 * leaves the memory window.
 */
async function allowed(ip: string, database: boolean): Promise<boolean> {
  if (!memoryLimit(hashIp(ip))) return false;
  if (!database) return true;
  try {
    return await rateLimit("contact", ip, HOUR, PER_HOUR);
  } catch {
    return true;
  }
}

const memory = new Map<string, number[]>();
function memoryLimit(key: string): boolean {
  const now = Date.now();
  const recent = (memory.get(key) ?? []).filter((t) => now - t < HOUR * 1000);
  if (recent.length >= PER_HOUR) return false;
  recent.push(now);
  memory.set(key, recent);
  if (memory.size > 10_000) memory.delete(memory.keys().next().value!);
  return true;
}

async function store(input: ContactInput, ip: string, configured: boolean): Promise<boolean> {
  if (!configured) return false;
  try {
    const { stored } = await saveContactMessage({
      ip: ip === "unknown" ? null : ip,
      name: input.name,
      email: input.email,
      company: input.company || null,
      topic: input.topic,
      message: input.message,
      lang: input.lang,
    });
    return stored;
  } catch {
    return false;
  }
}

async function notify(input: ContactInput, configured: boolean): Promise<boolean> {
  const sender = configured ? emailSender() : null;
  const to = contactRecipients();
  if (!sender || to.length === 0) return false;
  const topic = services.find((s) => s.id === input.topic)?.name ?? "Other";
  const result = await sender.send({
    from: emailFrom(),
    to,
    replyTo: input.email,
    subject: `Sandy Labs contact: ${topic} (${input.name.slice(0, 60)})`,
    text: [
      `Name: ${input.name}`,
      `E-mail: ${input.email}`,
      `Company: ${input.company || "-"}`,
      `Topic: ${topic}`,
      `Language: ${input.lang}`,
      "",
      input.message,
    ].join("\n"),
  });
  return result.ok;
}
