import { Badge } from "@/components/ui/empty";
import { Icon, type IconName } from "@/components/ui/icon";
import { clock, DAYS, isOpen, manilaNow, type ShopInfo } from "@/config/shop-info";
import type { Dict } from "@/i18n";

/** The shop's prices, hours and contacts, as customers see them. Only filled-in parts show. */
export function ShopDetails({ info, t, now = new Date() }: { info: ShopInfo; t: Dict["shop"]; now?: Date }) {
  const p = t.public, today = manilaNow(now).day, open = info.hours && isOpen(info.hours, now);
  const contacts = ([
    info.phone && ["call", p.call, info.phone, `tel:${info.phone.replace(/[^\d+]/g, "")}`],
    info.email && ["mail", p.email, info.email, `mailto:${info.email}`],
    info.link && ["link", p.link, info.link.replace(/^https:\/\/(www\.)?|\/$/g, ""), info.link],
  ].filter(Boolean) as [IconName, string, string, string][]);
  const heading = "text-2xl font-extrabold";
  return (
    <div className="grid gap-7" data-testid="shop-details">
      {!!info.services?.length && <section className="grid gap-2"><h2 className={heading}>{p.services}</h2>
        <ul className="divide-y border-y">{info.services.map((s, i) => (
          <li key={i} className="flex items-start justify-between gap-4 py-2.5"><span className="min-w-0 [overflow-wrap:anywhere]"><b>{s.name}</b>{s.note && <span className="block text-[15px] text-[#4b4f59]">{s.note}</span>}</span>
            {s.price && <b className="max-w-[50%] flex-none text-right [overflow-wrap:anywhere]">{s.price}</b>}</li>))}</ul></section>}
      {info.hours && <section className="grid gap-2"><h2 className={`${heading} flex flex-wrap items-center gap-x-3`}>{p.hours}<Badge tone={open ? "green" : "dark"}>{open ? p.open : p.closedNow}</Badge></h2>
        <ul className="divide-y border-y">{DAYS.map((d) => {
          const h = info.hours![d];
          return <li key={d} className={`flex justify-between gap-4 py-2 ${d === today ? "font-bold" : ""}`}><span>{t.days[d]}</span><span className="tabular-nums">{!h ? p.closed : h[0] === h[1] ? p.allDay : `${clock(h[0])} – ${clock(h[1])}`}</span></li>;
        })}</ul>{info.hoursNote && <p>{info.hoursNote}</p>}</section>}
      {(contacts.length > 0 || info.address || info.map) && <section className="grid gap-1"><h2 className={heading}>{p.contact}</h2>
        {info.address && <p className="flex items-start gap-2 py-1.5"><Icon name="pin" className="mt-0.5 size-5" />{info.address}</p>}
        {contacts.map(([icon, label, text, href]) => (
          <a key={icon} href={href} {...(icon === "link" && { target: "_blank", rel: "noopener noreferrer" })} className="inline-flex min-h-12 items-center gap-2 justify-self-start font-bold underline underline-offset-4"><Icon name={icon} /><span className="sr-only">{label}: </span><span className="[overflow-wrap:anywhere]">{text}</span></a>))}
        {info.map && <a href={info.map} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-2 justify-self-start font-bold underline underline-offset-4"><Icon name="pin" />{p.map}</a>}
      </section>}
    </div>
  );
}
