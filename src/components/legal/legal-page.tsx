import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { legal as facts } from "@/config/brand";
import type { Block, LegalDoc } from "@/i18n/en/legal";
import { dates, getT } from "@/i18n/server";
import { LegalLinks } from "./legal-links";
import { OpenFromHash } from "./open-from-hash";

/** Tables become stacked cards, which read better than columns on a 360 px phone. */
function Body({ block }: { block: Block }) {
  if (typeof block === "string") return <p>{block}</p>;
  if ("list" in block) return <ul className="grid list-disc gap-2 pl-6">{block.list.map((item) => <li key={item}>{item}</li>)}</ul>;
  const { head, rows } = block.table;
  return (
    <ul className="grid gap-2">{rows.map((row) => (
      <li key={row[0]} className="grid gap-1 border-2 border-[#d9dbe0] p-3">
        <b>{row[0]}</b>
        {row.slice(1).map((cell, i) => <p key={i}>{head.length > 2 && <span className="font-bold text-[#4b4f59]">{head[i + 1]}: </span>}{cell}</p>)}
      </li>
    ))}</ul>
  );
}

/**
 * The Privacy notice and Terms share one layout: a short summary in plain words first,
 * then every section closed, like Help, so a customer on a small phone isn't faced with a wall of text.
 */
export async function LegalPage({ doc, version, note }: { doc: LegalDoc; version: string; note?: string }) {
  const [t, d] = await Promise.all([getT(), dates()]);
  const p = t.legal.page;
  const updated = d.long.format(new Date(`${facts.updated}T12:00:00+08:00`));
  const contact: [string, string][] = [[p.contact.company, facts.company], [p.contact.address, facts.address], [p.contact.email, facts.privacyEmail], [p.contact.dpo, facts.dpoName]];
  return (
    <main className="mx-auto grid max-w-2xl gap-8 p-5 pb-16">
      <OpenFromHash />
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="-ml-1 inline-flex min-h-12 items-center gap-1.5 px-1 font-bold"><Icon name="back" />{t.common.home}</Link><LangSwitch />
      </div>
      <div className="grid gap-2">
        <h1 className="text-4xl font-extrabold">{doc.title}</h1>
        <p className="text-lg">{doc.intro}</p>
        <p className="text-[15px] text-[#4b4f59]">{p.updated(updated, version)}</p>
      </div>
      {!facts.ready && <p className="flex items-start gap-2 border-2 border-[#a30f1d] p-3 font-bold text-[#a30f1d]"><Icon name="warn" className="mt-0.5 size-5" />{p.draft}</p>}
      {note && <p data-testid="shop-note" className="border-2 border-[#15171c] bg-[#ffd52e] p-4 text-lg font-bold">{note}</p>}

      <section aria-labelledby="summary" className="grid gap-3">
        <h2 id="summary" className="text-2xl font-extrabold">{p.summaryTitle}</h2>
        <ul className="grid gap-3">{doc.summary.map(([icon, text]) => (
          <li key={text} className="flex items-start gap-3 text-lg">
            <span className="grid size-10 flex-none place-content-center bg-[#ffd52e]"><Icon name={icon} className="size-6" /></span><span className="pt-1.5">{text}</span>
          </li>
        ))}</ul>
      </section>

      <nav aria-labelledby="contents">
        <h2 id="contents" className="text-xl font-extrabold">{p.contents}</h2>
        <ol className="mt-1 grid sm:grid-cols-2 sm:gap-x-6">{doc.sections.map((s, i) => (
          <li key={s.id}><a href={`#${s.id}`} className="inline-flex min-h-12 items-center gap-2 font-bold underline underline-offset-4"><span className="tabular-nums">{i + 1}.</span>{s.title}</a></li>
        ))}</ol>
      </nav>

      <section aria-labelledby="details" className="grid gap-2">
        <h2 id="details" className="text-2xl font-extrabold">{p.details}</h2>
        <div className="divide-y-2 border-y-2">{doc.sections.map((s, i) => (
          <details key={s.id} id={s.id} className="group scroll-mt-4 py-1">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-lg font-bold"><span>{i + 1}. {s.title}</span><Icon name="chevron" className="size-5 transition-transform group-open:rotate-90" /></summary>
            <div className="grid gap-3 pb-5 text-[17px] leading-relaxed">{s.body.map((block, j) => <Body key={j} block={block} />)}</div>
          </details>
        ))}</div>
      </section>

      <section aria-labelledby="contact-box" className="grid gap-3 border-2 border-[#15171c] p-4">
        <h2 id="contact-box" className="text-2xl font-extrabold">{p.contact.title}</h2>
        <dl className="grid gap-2">{contact.map(([k, v]) => (
          <div key={k}><dt className="text-[15px] text-[#4b4f59]">{k}</dt><dd className="text-lg font-bold">{k === p.contact.email && !v.startsWith("[") ? <a className="underline" href={`mailto:${v}`}>{v}</a> : v}</dd></div>
        ))}
          <div><dt className="text-[15px] text-[#4b4f59]">{p.contact.regulator}</dt><dd className="text-lg font-bold"><a className="underline" href={facts.regulator.url} target="_blank" rel="noreferrer">privacy.gov.ph</a></dd></div>
        </dl>
      </section>
      <LegalLinks />
    </main>
  );
}
