"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { outline } from "@/components/ui/styles";
import { useT } from "@/i18n/client";
import { reminded } from "../../actions";

/** Opens the phone's own text app, and notes that this customer was reminded. */
export function SendReminder({ id, name, href }: { id: string; name: string; href: string }) {
  const k = useT().shop.reminders;
  const [done, setDone] = useState(false);
  return (
    <span className="flex flex-none flex-col items-end">
      <a className={outline} href={href} aria-label={`${k.send} ${name}`} onClick={() => { reminded(id).then((r) => setDone(r.ok), () => undefined); }}><Icon name="text" />{k.send}</a>
      <span role="status" className="text-[15px] font-bold text-[#0d6b37]">{done && k.sent}</span>
    </span>
  );
}
