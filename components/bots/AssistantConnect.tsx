"use client";

import Link from "next/link";
import { useState } from "react";
import { AssistantInbox } from "@/components/bots/AssistantInbox";
import type { DeskState } from "@/components/bots/DocumentParts";
import { botConnections } from "@/lib/bots/connections";
import { assistantConnectCopy as c, deskCopy } from "@/lib/bots/documents/copy";
import { botSetups } from "@/lib/bots/setup";
import { useLang } from "@/lib/i18n/lang";

export type Channels = { widgetSrc: string; chatUrl: string };

/**
 * The customer assistant's connect page: the line of code for the website and the direct chat
 * link, both as the bot engine serves them for this brand's assistant. Until the engine runs it
 * neither exists, and the page says so instead of showing a code that would do nothing. Below,
 * the inbox of what the chat took (once the engine has run the assistant).
 */
export function AssistantConnect({ workspaceId, state, channels, inbox }: { workspaceId: string; state: DeskState; channels: Channels | null; inbox: boolean }) {
  const { lang } = useLang();
  const name = botSetups.assistant.name[lang];
  const head = (
    <header>
      <p className="eyebrow">{name}</p>
      <h2 className="display-3 mt-4">{c.title[lang]}</h2>
    </header>
  );
  if (state === "not_set_up") {
    return (
      <div data-assistant-connect="not-set-up" className="grid max-w-[44rem] gap-5">
        {head}
        <p className="leading-relaxed text-ink/80">{c.notSetUp[lang]}</p>
        <Link href={`/bots/setup?bots=assistant&to=${workspaceId}`} className="btn btn-solid self-start">
          {deskCopy.setUp[lang].replace("{name}", name)} <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }
  const snippet = channels ? `<script src="${channels.widgetSrc}" async></script>` : null;
  const later = botConnections.assistant.later;
  return (
    <div data-assistant-connect={channels ? "ready" : state} className="grid gap-10">
      <div className="grid gap-4">
        {head}
        <p className="max-w-[44rem] leading-relaxed text-ink/80">{c.lede[lang]}</p>
        {!channels ? (
          <p data-channels-waiting className="max-w-[44rem] rounded-2xl border border-line bg-cream px-5 py-4 text-[0.98rem] leading-relaxed">
            {state === "live" ? c.unreachable[lang] : c.waiting[lang]}
          </p>
        ) : null}
      </div>

      {snippet && channels ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <section aria-labelledby="ch-code" className="grid content-start gap-3 rounded-[1.25rem] border border-line bg-cream p-5 sm:p-6">
            <h3 id="ch-code" className="font-medium">
              {c.code[lang]}
            </h3>
            <p className="text-[0.95rem] text-ink/80">{c.codeHow[lang]}</p>
            <pre data-widget-code className="overflow-x-auto rounded-xl bg-ink px-4 py-3 text-[0.85rem] text-cream">
              <code>{snippet}</code>
            </pre>
            <CopyButton text={snippet} />
          </section>
          <section aria-labelledby="ch-link" className="grid content-start gap-3 rounded-[1.25rem] border border-line bg-cream p-5 sm:p-6">
            <h3 id="ch-link" className="font-medium">
              {c.link[lang]}
            </h3>
            <p className="text-[0.95rem] text-ink/80">{c.linkHow[lang]}</p>
            <p data-chat-link className="truncate rounded-xl border border-line px-4 py-3 text-[0.92rem]">
              {channels.chatUrl}
            </p>
            <div className="flex flex-wrap gap-3">
              <CopyButton text={channels.chatUrl} />
              <a href={channels.chatUrl} target="_blank" rel="noopener noreferrer" className="btn btn-quiet">
                {c.open[lang]} <span aria-hidden>↗</span>
              </a>
            </div>
          </section>
        </div>
      ) : null}

      {inbox ? <AssistantInbox workspaceId={workspaceId} /> : null}

      {later.length ? (
        <p className="text-[0.92rem] text-stone" data-connect-later>
          {deskCopy.later[lang]}: {later.map((l) => l[lang]).join(" · ")}
        </p>
      ) : null}

      <Link href={`/workspace/${workspaceId}/bots`} className="text-link self-start">
        ← {deskCopy.back[lang]}
      </Link>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const { lang } = useLang();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-solid justify-self-start"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          window.setTimeout(() => setDone(false), 2000);
        } catch {
          // No clipboard (an old browser or a blocked permission): the text stays selectable.
        }
      }}
    >
      <span aria-live="polite">{done ? c.copied[lang] : c.copy[lang]}</span>
    </button>
  );
}
