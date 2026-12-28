"use client";
import { useState, useTransition } from "react";
import { Notice } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { outline, solid } from "@/components/ui/styles";
import { useToast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { reviewDecision } from "../../actions";

/** Show or hide one review. Either can be changed later from the other tab. */
export function Decide({ id, show, hide }: { id: string; show: boolean; hide: boolean }) {
  const t = useT();
  const k = t.reviews.owner;
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const go = (approve: boolean) => start(async () => {
    setError(null);
    try {
      const r = await reviewDecision(id, approve);
      if (r.ok) toast(r.data);
      else setError(r.message);
    } catch {
      setError(t.common.noConnection);
    }
  });
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        {show && <button type="button" className={solid} disabled={busy} onClick={() => go(true)}><Icon name="check" />{k.approve}</button>}
        {hide && <button type="button" className={outline} disabled={busy} onClick={() => go(false)}><Icon name="x" />{k.reject}</button>}
      </div>
      {error && <Notice ok={false}>{error}</Notice>}
    </div>
  );
}
