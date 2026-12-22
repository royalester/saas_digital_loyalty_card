"use client";
import { useSwitchLang, useT } from "@/i18n/client";
import { Icon } from "./icon";

/** One tap swaps English and Filipino. The label is written in the other language, so either reader finds it, and starts with the visible EN/FIL so voice control can say what it sees. */
export function LangSwitch({ className = "" }: { className?: string }) {
  const t = useT();
  const { toggle, busy } = useSwitchLang();
  return (
    <button type="button" onClick={toggle} disabled={busy} data-testid="lang-switch" aria-label={`${t.common.lang.other}: ${t.common.lang.switchTo}`} title={t.common.lang.switchTo}
      className={`inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-1.5 px-2 font-bold disabled:opacity-50 ${className}`}>
      <Icon name="lang" /><span>{t.common.lang.other}</span>
    </button>
  );
}
