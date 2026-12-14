"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { actionErrors, clientError, myAccountCopy as c } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";

/** The account's deletion: the e-mail address typed again, then POST /api/account/delete. */
export function DeleteAccount({ email }: { email: string }) {
  const { lang } = useLang();
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reauth, setReauth] = useState(false);
  const [done, setDone] = useState(false);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matches || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: typed.trim() }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && body?.ok) {
        setDone(true);
        window.setTimeout(() => {
          router.replace("/");
          router.refresh();
        }, 2500);
      } else {
        const code = clientError(res.status === 429 && !body?.error ? "rate_limited" : body?.error);
        setReauth(code === "reauth");
        setError(actionErrors[code][lang]);
      }
    } catch {
      setError(actionErrors.generic[lang]);
    }
    setBusy(false);
  };

  if (done)
    return (
      <p role="status" className="text-[1.05rem]" data-account-deleted>
        {c.deleted[lang]}
      </p>
    );
  return (
    <form onSubmit={(e) => void submit(e)} className="grid max-w-[30rem] gap-3" data-delete-account>
      <label htmlFor="confirm-email" className="text-[0.92rem]">
        {c.confirmLabel[lang]}
      </label>
      <input
        id="confirm-email"
        type="email"
        autoComplete="off"
        spellCheck={false}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={email}
        className="rounded-full border border-line bg-white/70 px-5 py-3"
      />
      <button
        type="submit"
        disabled={!matches || busy}
        className="btn justify-self-start border border-[#9a3b2e] text-[#9a3b2e] disabled:opacity-40"
      >
        {busy ? c.deleting[lang] : c.deleteButton[lang]}
      </button>
      <div aria-live="polite">
        {error ? (
          <p role="alert" className="text-[0.92rem] text-[#9a3b2e]">
            {error}{" "}
            {reauth ? (
              <Link href="/auth/sign-in?next=/account" className="text-link">
                {c.signInAgain[lang]}
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>
    </form>
  );
}
