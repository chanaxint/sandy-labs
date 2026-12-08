"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { accountCopy, actionErrors, clientError, workspaceCopy, type ClientError } from "@/lib/account/copy";
import type { AssistantTurnResult } from "@/lib/agents/contracts";
import type { ServiceId } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

type Notice =
  | { kind: Exclude<AssistantTurnResult["status"], "ok">; reply: string }
  | { kind: "failed"; error: ClientError }
  | { kind: "ok"; reply: string };

/**
 * The brief form: the message goes to the central Sandy assistant (POST …/assistant), which
 * routes it. From a team's page `serviceId` names that team as context; Sandy still decides.
 * Every answer is shown as it is: not connected, a limit, a service outside the plan, an
 * error, or (with `showReply`) Sandy's own reply.
 */
export function BriefBox({
  workspaceId,
  serviceId,
  idPrefix = "brief",
  placeholder,
  showReply = false,
}: {
  workspaceId: string;
  serviceId?: ServiceId;
  idPrefix?: string;
  placeholder?: string;
  showReply?: boolean;
}) {
  const { lang } = useLang();
  const router = useRouter();
  const c = workspaceCopy.assistant;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/assistant`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, lang, ...(serviceId ? { serviceId } : {}) }),
      });
      const body = (await res.json().catch(() => null)) as (AssistantTurnResult & { error?: string }) | null;
      if (!res.ok || !body?.status) setNotice({ kind: "failed", error: clientError(body?.error) });
      else if (body.status === "ok") {
        setText("");
        if (showReply && body.reply) setNotice({ kind: "ok", reply: body.reply });
      } else setNotice({ kind: body.status, reply: body.reply });
      router.refresh();
    } catch {
      setNotice({ kind: "failed", error: "generic" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="grid gap-3">
      <label htmlFor={idPrefix} className="text-[0.9rem] text-ink/80">
        {c.label[lang]}
      </label>
      <textarea
        id={idPrefix}
        name="brief"
        rows={5}
        maxLength={4000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder ?? c.placeholder[lang]}
        className="field min-h-[9rem]"
        data-lenis-prevent
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy || !text.trim()} className="btn btn-solid disabled:opacity-50">
          {busy ? accountCopy.sending[lang] : c.send[lang]}
        </button>
      </div>
      <div aria-live="polite">
        {notice ? (
          <div role="status" data-assistant-state={notice.kind} className="mt-2 rounded-[1rem] border border-line bg-cream p-4">
            <p className="eyebrow">
              {notice.kind === "failed" ? c.states.error[lang] : notice.kind === "ok" ? workspaceCopy.service.sent[lang] : c.states[notice.kind][lang]}
            </p>
            <p className="mt-2 leading-relaxed whitespace-pre-line">
              {notice.kind === "failed" ? actionErrors[notice.error][lang] : notice.reply || actionErrors.admin_missing[lang]}
            </p>
            {notice.kind === "service_not_included" ? (
              <Link href={`/workspace/${workspaceId}/plan`} className="text-link mt-3 inline-block">
                {c.addService[lang]} →
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </form>
  );
}
