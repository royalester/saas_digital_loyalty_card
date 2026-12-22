"use client";
import { ConfirmButton } from "@/components/ui/dialog";
import { useT } from "@/i18n/client";
import { undoEntry } from "../../../actions";

export function UndoButton({ membershipId, entryId, what }: { membershipId: string; entryId: string; what: string }) {
  const k = useT().owner.customer;
  return <ConfirmButton label={k.undo} icon="undo" title={k.undoTitle} text={k.undoText(what)} confirm={k.undo} reasons={[...k.reasons, ""]} reasonLabel={k.undoWhy}
    action={undoEntry.bind(null, membershipId, entryId)} />;
}
