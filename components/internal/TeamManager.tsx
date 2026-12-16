"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CallRole } from "@/lib/db/types";
import { roleLabels, teamCopy as t } from "@/lib/internal/calls/team";
import { useLang } from "@/lib/i18n/lang";

/**
 * The manager's team page (docs/call-list.md "The team"): add someone who has signed up on the
 * site by their e-mail, with a role and a name the team sees; change a role; take someone off
 * the team or back. The database checks each change again.
 */
export type Member = { user_id: string; email: string; display_name: string | null; role: CallRole; active: boolean };
const roles: CallRole[] = ["caller", "closer", "manager"];

async function send(method: "POST" | "PATCH", body: unknown): Promise<{ ok: boolean; result?: string }> {
  try {
    const res = await fetch("/api/internal/team", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const got = (await res.json().catch(() => null)) as { result?: string } | null;
    return { ok: res.ok, result: got?.result };
  } catch {
    return { ok: false };
  }
}

export function TeamManager({ members, me }: { members: Member[]; me: string }) {
  const { lang } = useLang();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<CallRole>("caller");
  const [state, setState] = useState<"idle" | "busy" | "added" | "no_account" | "error">("idle");

  const add = async () => {
    setState("busy");
    const got = await send("POST", { email: email.trim(), role, name: name.trim() || undefined });
    if (!got.ok) return setState("error");
    if (got.result === "no_account") return setState("no_account");
    setState("added");
    setEmail("");
    setName("");
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 lg:mx-0 lg:px-0 pt-6 pb-16 sm:px-6 sm:pt-8" data-team>
      <h1 className="text-[clamp(1.6rem,6vw,2.2rem)] leading-tight font-medium">{t.teamTitle[lang]}</h1>
      <p className="mt-3 max-w-[40rem] leading-relaxed text-ink/80">{t.teamLede[lang]}</p>

      <form
        className="mt-6 grid gap-3 rounded-2xl border border-line bg-cream p-5 sm:grid-cols-[1.4fr_1fr_auto_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
        data-team-add
      >
        <label className="grid gap-1 text-[0.92rem]">
          <span>{t.email[lang]}</span>
          <input type="email" required maxLength={320} value={email} onChange={(e) => setEmail(e.target.value)} className="field" autoComplete="off" />
        </label>
        <label className="grid gap-1 text-[0.92rem]">
          <span>{t.name[lang]}</span>
          <input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="field" />
        </label>
        <label className="grid gap-1 text-[0.92rem]">
          <span>{t.role[lang]}</span>
          <select value={role} onChange={(e) => setRole(e.target.value as CallRole)} className="field">
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleLabels[r][lang]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={state === "busy" || !email.trim()} className="btn btn-solid disabled:opacity-50">
          {t.add[lang]}
        </button>
        {state === "added" || state === "no_account" || state === "error" ? (
          <p role="status" className={`text-[0.92rem] sm:col-span-4 ${state === "added" ? "text-stone" : "text-[#9a3b2e]"}`} data-team-result={state}>
            {state === "added" ? t.added[lang] : state === "no_account" ? t.noAccount[lang] : t.failed[lang]}
          </p>
        ) : null}
      </form>

      <ul className="mt-8 grid gap-3" data-team-list>
        {members.map((m) => (
          <MemberRow key={m.user_id} member={m} self={m.user_id === me} />
        ))}
      </ul>
      <p className="mt-6 text-[0.88rem] text-stone">{t.offNote[lang]}</p>
    </div>
  );
}

function MemberRow({ member: m, self }: { member: Member; self: boolean }) {
  const { lang } = useLang();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const change = async (body: { role?: CallRole; active?: boolean }) => {
    setState("busy");
    const got = await send("PATCH", { user_id: m.user_id, ...body });
    setState(got.ok ? "saved" : "error");
    if (got.ok) router.refresh();
  };
  return (
    <li className={`grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-[1fr_auto_auto] sm:items-center ${m.active ? "bg-white/50" : "opacity-60"}`} data-member={m.email}>
      <div className="min-w-0">
        <p className="font-medium break-words">
          {m.display_name ?? m.email.split("@")[0]}
          {self ? <span className="ml-2 text-[0.85rem] font-normal text-stone">({t.you[lang]})</span> : null}
        </p>
        <p className="text-[0.88rem] break-all text-stone">
          {m.email} · {m.active ? t.active[lang] : t.inactive[lang]}
        </p>
        {state === "saved" || state === "error" ? (
          <p role="status" className={`mt-1 text-[0.85rem] ${state === "saved" ? "text-stone" : "text-[#9a3b2e]"}`}>
            {state === "saved" ? t.saved[lang] : t.failed[lang]}
          </p>
        ) : null}
      </div>
      <label className="grid gap-1 text-[0.85rem]">
        <span className="sr-only">{t.role[lang]}</span>
        <select value={m.role} disabled={self || state === "busy"} onChange={(e) => void change({ role: e.target.value as CallRole })} className="field" data-member-role>
          {roles.map((r) => (
            <option key={r} value={r}>
              {roleLabels[r][lang]}
            </option>
          ))}
        </select>
      </label>
      {self ? (
        <span />
      ) : (
        <button type="button" disabled={state === "busy"} className="btn btn-quiet disabled:opacity-50" onClick={() => void change({ active: !m.active })} data-member-toggle>
          {m.active ? t.takeOff[lang] : t.takeBack[lang]}
        </button>
      )}
    </li>
  );
}
