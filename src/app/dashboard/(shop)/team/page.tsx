import Link from "next/link";
import { ConfirmButton } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { team } from "@/modules/owners/service";
import { addPerson, disconnect, removePerson } from "../../actions";
import { ActionForm, Field } from "../../ui";
import { ConnectPhone, PinReset } from "./connect";

const list = "mb-6 divide-y-2 border-y-2", row = "flex flex-wrap items-center justify-between gap-x-3 py-2";
/** A numbered step with a tick once it's done. */
const Step = ({ n, done, title, text, doneLabel }: { n: number; done: boolean; title: string; text: string; doneLabel: string }) => (
  <div className="mb-4 flex items-start gap-3">
    <span className={`grid size-10 flex-none place-content-center text-xl font-extrabold ${done ? "bg-[#0d6b37] text-white" : "bg-[#ffd52e]"}`}>{done ? <Icon name="check" className="size-6" /> : n}</span>
    <div><h2 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold">{title}{done && <Badge tone="green">{doneLabel}</Badge>}</h2><p>{text}</p></div>
  </div>
);

export default async function Team() {
  const [t, crew] = await Promise.all([getT(), requireOwner().then(team)]);
  const m = t.owner.team;
  return (
    <div className="grid gap-7">
      <PageHead title={m.title} text={m.text} />
      <div className="grid gap-12 md:grid-cols-2">
        <section id="people" className="scroll-mt-24">
          <Step n={1} done={crew.people.length > 0} title={m.step1} text={m.step1Text} doneLabel={m.doneStep} />
          {crew.people.length ? <ul className={list}>{crew.people.map((p) => (
            <li key={p.id} className={row}><span className="flex items-center gap-2"><Icon name="person" /><span><b>{p.name}</b><br />{p.role === "manager" ? m.manager : m.staff}</span></span>
              <span className="flex"><PinReset id={p.id} name={p.name} />
                <ConfirmButton label={m.remove} title={m.removeTitle(p.name)} text={m.removeText} confirm={m.remove} action={removePerson.bind(null, p.id)} /></span></li>))}</ul>
            : <p className="mb-4 font-bold">{m.noPeople}</p>}
          {crew.maxStaff !== null && <p className="mb-3">{t.features.owner.staffCount(crew.people.length, crew.maxStaff)}{crew.people.length >= crew.maxStaff && <> {t.features.owner.staffFull} <Link href="/dashboard/billing" className="font-bold underline">{t.owner.seePlans}</Link></>}</p>}
          {(crew.maxStaff === null || crew.people.length < crew.maxStaff) && <ActionForm action={addPerson} submit={m.addPerson} icon="addPerson" clear>
            <Field label={m.name} name="name" maxLength={40} required />
            <Field label={m.pin} name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required />
            <label className="flex min-h-12 items-center gap-3"><input type="checkbox" name="manager" className="size-6 flex-none accent-[#15171c]" />{m.managerBox}</label>
          </ActionForm>}
        </section>
        <section id="phones" className="scroll-mt-24">
          <Step n={2} done={crew.devices.length > 0} title={m.step2} text={m.step2Text} doneLabel={m.doneStep} />
          {crew.devices.length > 0 ? <ul className={list}>{crew.devices.map((d) => (
            <li key={d.id} className={row}><span className="flex items-center gap-2"><Icon name="phone" /><b>{d.name}</b></span>
              <ConfirmButton label={m.disconnect} title={m.disconnectTitle(d.name)} text={m.disconnectText} confirm={m.disconnect} action={disconnect.bind(null, d.id)} /></li>))}</ul>
            : <p className="mb-4 font-bold">{m.noPhones}</p>}
          <ConnectPhone branches={crew.branches} />
        </section>
      </div>
    </div>
  );
}
