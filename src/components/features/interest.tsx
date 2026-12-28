"use client";
import { useState, useTransition } from "react";
import { interested } from "@/app/dashboard/actions";
import { Notice } from "@/components/ui/empty";
import { outline } from "@/components/ui/styles";
import type { FeatureKey } from "@/config/features";
import { useT } from "@/i18n/client";

export function InterestButton({ feature, asked }: { feature: FeatureKey; asked: boolean }) {
  const t = useT();
  const [done, setDone] = useState(asked);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (done) return <p role="status" className="min-h-12 content-center font-bold">{t.features.owner.thanks}</p>;
  return (
    <>
      <button type="button" className={outline} disabled={busy} onClick={() => start(async () => {
        try {
          const r = await interested(feature);
          if (r.ok) setDone(true); else setError(r.message);
        } catch { setError(t.common.noConnection); }
      })}>{busy ? t.common.working : t.features.owner.interested}</button>
      {error && <Notice ok={false}>{error}</Notice>}
    </>
  );
}
