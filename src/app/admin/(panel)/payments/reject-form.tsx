"use client";
import { ActionForm, Field } from "../../../dashboard/ui";
import { reject } from "../../actions";

export const RejectForm = ({ paymentId }: { paymentId: string }) => (
  <details><summary className="cursor-pointer font-bold underline">Reject</summary>
    <div className="mt-2"><ActionForm action={reject.bind(null, paymentId)} submit="Reject payment"><Field label="Reason the owner will see" name="note" required minLength={3} maxLength={200} /></ActionForm></div>
  </details>
);
