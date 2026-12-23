"use client";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/dialog";
import { useT } from "@/i18n/client";
import { customerOffers, removeCustomer } from "../../../actions";

/** The owner's side of a privacy request: stop offer texts, or erase the customer. */
export function CustomerPrivacy({ id, name, canText }: { id: string; name: string; canText: boolean }) {
  const k = useT().owner.customer;
  const router = useRouter();
  const offers = canText ? k.offersOff : k.offersOn;
  return (
    <section className="grid gap-2">
      <h2 className="text-2xl font-extrabold">{k.privacyTitle}</h2>
      <p className="max-w-prose">{k.privacyText}</p>
      <div className="flex flex-wrap gap-2">
        <ConfirmButton look="outline" tone="normal" icon="text" label={offers} title={offers} text={canText ? k.offersOffText : k.offersOnText} confirm={offers}
          action={customerOffers.bind(null, id, !canText)} testId="customer-offers" />
        <ConfirmButton look="outline" icon="x" label={k.remove} title={k.removeTitle} text={k.removeText(name)} confirm={k.remove}
          reasons={[...k.removeReasons, ""]} reasonLabel={k.removeWhy} action={removeCustomer.bind(null, id)} onDone={() => router.replace("/dashboard/customers")} testId="remove-customer" />
      </div>
    </section>
  );
}
