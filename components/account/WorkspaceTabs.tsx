"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { workspaceCopy } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";

const tabs = ["overview", "assistant", "memory", "tasks", "files", "plan"] as const;

/** The workspace's sections; scrolls sideways on phones. */
export function WorkspaceTabs({ id }: { id: string }) {
  const { lang } = useLang();
  const pathname = usePathname();
  const base = `/workspace/${id}`;
  return (
    <nav aria-label={workspaceCopy.tabsLabel[lang]} className="-mx-4 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-6 text-[0.95rem] md:gap-9">
        {tabs.map((t) => {
          const href = t === "overview" ? base : `${base}/${t}`;
          return (
            <li key={t}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined} className="ws-tab block">
                {workspaceCopy.tabs[t][lang]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
