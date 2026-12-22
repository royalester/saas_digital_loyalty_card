"use client";
import { useT } from "@/i18n/client";
import { ActionForm, Field } from "../../../dashboard/ui";
import { reject } from "../../actions";

export function RejectForm({ paymentId }: { paymentId: string }) {
  const g = useT().admin.payments;
  return (
    <details><summary className="min-h-12 cursor-pointer content-center font-bold underline">{g.reject}</summary>
      <div className="mt-2"><ActionForm action={reject.bind(null, paymentId)} submit={g.rejectButton}><Field label={g.rejectNote} name="note" required minLength={3} maxLength={200} /></ActionForm></div>
    </details>
  );
}
