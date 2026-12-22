"use client";
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import type { Result } from "@/lib/action";
import { useT } from "@/i18n/client";
import { Notice } from "./empty";
import { Icon, type IconName } from "./icon";
import { danger, field, outline, quiet, solid } from "./styles";
import { useToast } from "./toast";

/** A real in-page dialog: Esc or a tap outside closes it, and focus stays inside while it's open. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto w-[min(92vw,30rem)] border-2 border-[#15171c] bg-white p-0 text-[#15171c] backdrop:bg-[#15171c]/60">
      {open && <div className="grid gap-4 p-5"><h2 id={id} className="text-2xl font-extrabold leading-tight">{title}</h2>{children}</div>}
    </dialog>
  );
}

type Props = {
  label: string;
  title: string;
  text?: string;
  confirm: string;
  action: (reason: string) => Promise<Result<string>>;
  icon?: IconName;
  tone?: "danger" | "normal";
  look?: "quiet" | "outline" | "solid";
  /** Ask why, with ready-made answers to tap. "" stands for "Other", which opens a text box. */
  reasons?: string[];
  reasonLabel?: string;
  onDone?: () => void;
  /** Skip the green notice, for screens that show their own. */
  silent?: boolean;
  className?: string;
  testId?: string;
};
/** A button that asks first. Replaces the browser's own confirm and prompt boxes. */
export function ConfirmButton({ label, title, text, confirm, action, icon, tone = "danger", look = "quiet", reasons, reasonLabel, onDone, silent, className = "", testId }: Props) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [other, setOther] = useState("");
  const [busy, start] = useTransition();
  const reason = pick === "" ? other.trim() : (pick ?? "");
  const ready = !reasons || reason.length >= 3;
  const go = () => start(async () => {
    try {
      const r = await action(reason);
      if (!r.ok) return setError(r.message);
      setOpen(false);
      if (!silent) toast(r.data);
      onDone?.();
    } catch {
      setError(t.common.noConnection);
    }
  });
  const button = { quiet, outline, solid }[look];
  return (
    <>
      <button type="button" data-testid={testId} className={`${button} ${className}`} disabled={busy} onClick={() => { setError(null); setPick(null); setOther(""); setOpen(true); }}>
        {icon && <Icon name={icon} />}{label}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        {text && <p className="text-lg">{text}</p>}
        {reasons && (
          <fieldset className="grid gap-2"><legend className="mb-1 font-bold">{reasonLabel}</legend>
            {reasons.map((r) => (
              <label key={r || "other"} className="flex min-h-12 cursor-pointer items-center gap-3 border-2 border-[#b9bcc4] px-3 has-checked:border-[#15171c] has-checked:bg-[#ffd52e]">
                <input type="radio" name="reason" checked={pick === r} onChange={() => setPick(r)} className="size-5 accent-[#15171c]" />{r || t.common.other}
              </label>))}
            {pick === "" && <input aria-label={t.common.otherReason} autoFocus value={other} maxLength={200} onChange={(e) => setOther(e.target.value)} className={field} />}
          </fieldset>
        )}
        {error && <Notice ok={false}>{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={outline} onClick={() => setOpen(false)}>{t.common.cancel}</button>
          <button type="button" className={tone === "danger" ? danger : solid} disabled={busy || !ready} onClick={go}>{busy ? t.common.working : confirm}</button>
        </div>
      </Dialog>
    </>
  );
}
