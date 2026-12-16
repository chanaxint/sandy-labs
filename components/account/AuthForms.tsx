"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { codeSignInAction, requestResetAction, signInAction, signUpAction, updatePasswordAction, type AuthState } from "@/app/(account)/auth/actions";
import { accountCopy, authCopy, type AuthError } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";

type Action = (prev: AuthState, form: FormData) => Promise<AuthState>;

function Submit({ label }: { label: Localized }) {
  const { pending } = useFormStatus();
  const { lang } = useLang();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid w-full justify-center disabled:opacity-60 sm:w-auto">
      {pending ? accountCopy.sending[lang] : label[lang]}
    </button>
  );
}

function ErrorNote({ error }: { error?: AuthError }) {
  const { lang } = useLang();
  return (
    <p role="alert" aria-live="polite" className="min-h-[1.5rem] text-[0.95rem] text-[#9a3b2e]">
      {error ? authCopy.errors[error][lang] : null}
    </p>
  );
}

export function Field({
  id,
  label,
  hint,
  ...input
}: { id: string; label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-[0.9rem] text-ink/80">
        {label}
      </label>
      <input id={id} name={id} className="field" aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint ? (
        <p id={`${id}-hint`} className="text-[0.82rem] text-stone">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function FormShell({ action, children, submit, initialError }: { action: Action; children: (state: AuthState) => ReactNode; submit: Localized; initialError?: AuthError }) {
  const [state, formAction] = useActionState(action, { error: initialError });
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {children(state)}
      <ErrorNote error={state.error} />
      <div>
        <Submit label={submit} />
      </div>
    </form>
  );
}

export function SignInForm({ next, initialError }: { next: string; initialError?: AuthError }) {
  const { lang } = useLang();
  const c = authCopy;
  const [mode, setMode] = useState<"password" | "code">("password");
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label={c.signIn.submit[lang]}>
        {(["password", "code"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            data-sign-in-mode={m}
            className={`min-h-10 rounded-full border px-4 text-[0.95rem] ${mode === m ? "border-ink bg-ink text-cream" : "border-line hover:border-ink/40"}`}
          >
            {m === "password" ? c.signIn.withPassword[lang] : c.signIn.withCode[lang]}
          </button>
        ))}
      </div>
      {mode === "password" ? (
        <FormShell action={signInAction} submit={c.signIn.submit} initialError={initialError}>
          {(s) => (
            <>
              <input type="hidden" name="next" value={next} />
              <Field id="email" type="email" label={c.email[lang]} autoComplete="email" required defaultValue={s.email} />
              <Field id="password" type="password" label={c.password[lang]} autoComplete="current-password" required />
            </>
          )}
        </FormShell>
      ) : (
        <CodeSignIn next={next} />
      )}
      <div className="grid gap-2 border-t border-line pt-5 text-[0.95rem]">
        <Link href="/auth/reset" className="text-link justify-self-start">
          {c.forgot[lang]}
        </Link>
        <p className="text-stone">
          {c.noAccount[lang]}{" "}
          <Link href={`/auth/sign-up?next=${encodeURIComponent(next)}`} className="text-link text-ink">
            {accountCopy.signUp[lang]}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const { lang } = useLang();
  const c = authCopy;
  return (
    <div className="grid gap-6">
      <FormShell action={signUpAction} submit={c.signUp.submit}>
        {(s) => (
          <>
            <input type="hidden" name="next" value={next} />
            <Field id="email" type="email" label={c.email[lang]} autoComplete="email" required defaultValue={s.email} />
            <Field id="password" type="password" label={c.password[lang]} hint={c.passwordHint[lang]} autoComplete="new-password" minLength={10} required />
            <Field id="confirm" type="password" label={c.confirmPassword[lang]} autoComplete="new-password" minLength={10} required />
          </>
        )}
      </FormShell>
      <p className="border-t border-line pt-5 text-[0.95rem] text-stone">
        {c.haveAccount[lang]}{" "}
        <Link href={`/auth/sign-in?next=${encodeURIComponent(next)}`} className="text-link text-ink">
          {accountCopy.signIn[lang]}
        </Link>
      </p>
    </div>
  );
}

export function ResetForm() {
  const { lang } = useLang();
  return (
    <FormShell action={requestResetAction} submit={authCopy.reset.submit}>
      {(s) => <Field id="email" type="email" label={authCopy.email[lang]} autoComplete="email" required defaultValue={s.email} />}
    </FormShell>
  );
}

export function UpdatePasswordForm() {
  const { lang } = useLang();
  const c = authCopy;
  return (
    <FormShell action={updatePasswordAction} submit={c.update.submit}>
      {() => (
        <>
          <Field id="password" type="password" label={c.newPassword[lang]} hint={c.passwordHint[lang]} autoComplete="new-password" minLength={10} required />
          <Field id="confirm" type="password" label={c.confirmPassword[lang]} autoComplete="new-password" minLength={10} required />
        </>
      )}
    </FormShell>
  );
}

/** Sign-in with a one-time code sent by e-mail: the address first, then the code. */
function CodeSignIn({ next }: { next: string }) {
  const { lang } = useLang();
  const c = authCopy;
  const [state, formAction] = useActionState(codeSignInAction, {});
  // "Use another address": back to the first step until the next answer comes.
  const [dismissed, setDismissed] = useState<object | null>(null);
  const sent = Boolean(state.sent && state.email) && state !== dismissed;
  return (
    <form action={formAction} className="grid gap-5" noValidate data-code-sign-in>
      <input type="hidden" name="next" value={next} />
      {sent ? (
        <>
          <input type="hidden" name="email" value={state.email} />
          <p className="leading-relaxed text-ink/80" role="status" data-code-sent>
            {c.signIn.codeSent[lang].replace("{email}", state.email!)}
          </p>
          <Field id="code" label={c.signIn.codeLabel[lang]} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10} required autoFocus />
        </>
      ) : (
        <Field id="email" type="email" label={c.email[lang]} autoComplete="email" required defaultValue={state.email} />
      )}
      <ErrorNote error={state.error} />
      <div className="flex flex-wrap items-center gap-4">
        <Submit label={sent ? c.signIn.codeSubmit : c.signIn.sendCode} />
        {sent ? (
          <button type="button" className="text-link text-[0.95rem]" onClick={() => setDismissed(state)}>
            {c.signIn.codeAgain[lang]}
          </button>
        ) : null}
      </div>
    </form>
  );
}
