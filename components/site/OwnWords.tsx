"use client";

import { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";

/**
 * "Other", in their own words: the field that opens under a step's choices once "Other" is
 * picked (the start screen's audience, feel, wishes, website kind and look). Opening it puts
 * the cursor in it; one already open when the step comes back stays as it is.
 */
export function OwnWords({
  id,
  open,
  value,
  setValue,
  label,
  placeholder,
  maxLength = 60,
  onEnter,
}: {
  id: string;
  open: boolean;
  value: string;
  setValue: (v: string) => void;
  label: Localized;
  placeholder: Localized;
  maxLength?: number;
  onEnter?: () => void;
}) {
  const { lang } = useLang();
  const field = useRef<HTMLInputElement>(null);
  const was = useRef(open);
  useEffect(() => {
    if (open && !was.current) field.current?.focus();
    was.current = open;
  }, [open]);
  if (!open) return null;
  return (
    <div className="pick-in mt-4">
      <label htmlFor={id} className="mb-2 block text-[0.88rem] text-snow/80">
        {label[lang]}
      </label>
      <input
        id={id}
        ref={field}
        value={value}
        maxLength={maxLength}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        placeholder={placeholder[lang]}
        className="min-h-[3.4rem] w-full rounded-2xl border border-snow/30 bg-transparent px-4 text-[1rem] text-snow placeholder:text-snow/60 hover:border-snow/60 focus:border-snow focus:outline-none"
      />
    </div>
  );
}
