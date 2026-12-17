"use client";

import Link from "next/link";
import type { CallRole } from "@/lib/db/types";
import { teamCopy as t } from "@/lib/internal/calls/team";
import { customersCopy } from "@/lib/internal/customers";
import { useLang } from "@/lib/i18n/lang";

export type InternalPage = "list" | "queue" | "numbers" | "team" | "customers";

/** The call team's pages, as each role has them (docs/call-list.md "The team"). */
export function InternalNav({ role, current }: { role: CallRole; current: InternalPage }) {
  const { lang } = useLang();
  const links: { id: InternalPage; href: string; label: string }[] = [
    ...(role !== "closer" ? [{ id: "list" as const, href: "/internal/calls", label: t.navList[lang] }] : []),
    ...(role !== "caller" ? [{ id: "queue" as const, href: "/internal/calls/queue", label: t.navQueue[lang] }] : []),
    { id: "numbers", href: "/internal/calls/summary", label: t.navNumbers[lang] },
    ...(role === "manager"
      ? [
          { id: "team" as const, href: "/internal/team", label: t.navTeam[lang] },
          { id: "customers" as const, href: "/internal/customers", label: customersCopy.nav[lang] },
        ]
      : []),
  ];
  return (
    <nav aria-label={t.navTeam[lang]} className="mx-auto w-full max-w-[56rem] px-4 lg:mx-0 lg:px-0 pt-6 sm:px-6" data-internal-nav>
      <ul className="flex flex-wrap gap-2 text-[0.95rem]">
        {links.map((l) => (
          <li key={l.id}>
            <Link
              href={l.href}
              aria-current={l.id === current ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full border px-4 ${l.id === current ? "border-ink bg-ink text-cream" : "border-line hover:border-ink/40"}`}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
