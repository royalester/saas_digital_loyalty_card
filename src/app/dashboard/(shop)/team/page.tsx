import { requireOwner } from "@/lib/owner-session";
import { team } from "@/modules/owners/service";
import { addPerson, disconnect, removePerson } from "../../actions";
import { ActionForm, ConfirmButton, Field } from "../../ui";
import { ConnectPhone, PinReset } from "./connect";

const list = "mb-6 divide-y-2 border-y-2", row = "flex items-center justify-between gap-3 py-2";
export default async function Team() {
  const t = await team(await requireOwner());
  return (
    <div className="grid gap-12 md:grid-cols-2">
      <section><h2 className="mb-2 text-2xl font-extrabold">People</h2>
        {t.people.length ? <ul className={list}>{t.people.map((p) => (
          <li key={p.id} className={row}><span><b>{p.name}</b><br />{p.role === "manager" ? "Manager" : "Staff"}</span>
            <span className="flex"><PinReset id={p.id} name={p.name} /><ConfirmButton label="Remove" ask={`Remove ${p.name}? They lose access right away.`} action={removePerson.bind(null, p.id)} /></span></li>))}</ul>
          : <p className="mb-4">Add yourself first, as a manager.</p>}
        <ActionForm action={addPerson} submit="Add person">
          <Field label="Name" name="name" maxLength={40} required />
          <Field label="4-digit PIN" name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required />
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="manager" className="size-6 flex-none accent-[#15171c]" />Manager: can approve large amounts and undo mistakes</label>
        </ActionForm>
      </section>
      <section><h2 className="mb-2 text-2xl font-extrabold">Counter phones</h2><p className="mb-3">Only connected phones can give stamps.</p>
        {t.devices.length > 0 && <ul className={list}>{t.devices.map((d) => <li key={d.id} className={row}><b>{d.name}</b><ConfirmButton label="Disconnect" ask={`Disconnect ${d.name}? It stops working right away.`} action={disconnect.bind(null, d.id)} /></li>)}</ul>}
        <ConnectPhone branches={t.branches} />
      </section>
    </div>
  );
}
