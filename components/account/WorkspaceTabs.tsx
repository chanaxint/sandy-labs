"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { workspaceCopy } from "@/lib/account/copy";
import { services, type ServiceId } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

const tabs = ["overview", "assistant", "bots", "approvals", "tasks", "deliverables", "memory", "files", "plan"] as const;

/**
 * The workspace's sections, then its four teams (each marked when the plan doesn't open
 * it). Both rows scroll sideways on phones, set tighter there.
 */
export function WorkspaceTabs({ id, openServices, approvals = 0 }: { id: string; openServices: ServiceId[]; approvals?: number }) {
  const { lang } = useLang();
  const pathname = usePathname();
  const base = `/workspace/${id}`;
  return (
    <div>
      <nav aria-label={workspaceCopy.tabsLabel[lang]} className="-mx-4 overflow-x-auto border-b border-line px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <ul className="flex gap-5 text-[0.9rem] sm:gap-6 sm:text-[0.95rem] md:gap-8">
          {tabs.map((t) => {
            const href = t === "overview" ? base : `${base}/${t}`;
            return (
              <li key={t}>
                <Link href={href} aria-current={pathname === href ? "page" : undefined} className="ws-tab flex items-center gap-1.5">
                  {workspaceCopy.tabs[t][lang]}
                  {t === "approvals" && approvals > 0 ? (
                    <span className="rounded-full bg-ink px-1.5 py-px text-[0.7rem] leading-[1.35] text-ivory tabular-nums" data-approvals-count>
                      {approvals}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav aria-label={workspaceCopy.teamsLabel[lang]} className="-mx-4 mt-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <ul className="flex items-center gap-5 text-[0.84rem] sm:gap-7 sm:text-[0.9rem]">
          <li aria-hidden className="hidden shrink-0 text-[0.72rem] tracking-[0.14em] text-stone uppercase sm:block">
            {workspaceCopy.teamsLabel[lang]}
          </li>
          {services.map((s) => {
            const href = `${base}/service/${s.id}`;
            const open = openServices.includes(s.id);
            return (
              <li key={s.id}>
                <Link
                  href={href}
                  aria-current={pathname === href ? "page" : undefined}
                  className={`ws-tab flex items-center gap-2 py-2! ${open ? "" : "opacity-70"}`}
                  data-team-link={s.id}
                >
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: s.accent.base }} />
                  {s.name}
                  {open ? null : <span className="text-[0.72rem] text-stone">({workspaceCopy.notInPlanShort[lang]})</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
