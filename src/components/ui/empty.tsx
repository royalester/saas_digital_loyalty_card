import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";

/** An empty list says why it's empty and what to do next. */
export const Empty = ({ icon, title, text, children }: { icon: IconName; title: string; text?: string; children?: ReactNode }) => (
  <div className="grid justify-items-start gap-2 border-2 border-dashed border-[#b9bcc4] p-5">
    <Icon name={icon} className="size-8" />
    <p className="text-xl font-extrabold">{title}</p>
    {text && <p className="max-w-prose">{text}</p>}
    {children && <div className="mt-1 flex flex-wrap gap-2">{children}</div>}
  </div>
);

export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <div className="flex flex-col-reverse justify-end">
    <dt>{label}{hint && <span className="block text-[15px] text-[#4b4f59]">{hint}</span>}</dt>
    <dd className="text-4xl font-extrabold leading-tight tabular-nums">{value}</dd>
  </div>
);

export const Badge = ({ children, tone = "dark" }: { children: ReactNode; tone?: "dark" | "red" | "yellow" | "green" }) => {
  const look = { dark: "bg-[#15171c] text-white", red: "bg-[#a30f1d] text-white", yellow: "bg-[#ffd52e] text-[#15171c]", green: "bg-[#0d6b37] text-white" }[tone];
  return <span className={`inline-flex min-w-6 items-center justify-center px-1.5 py-0.5 text-sm font-bold leading-tight ${look}`}>{children}</span>;
};

/** Green after something worked, red when it didn't. */
export const Notice = ({ ok, children }: { ok: boolean; children: ReactNode }) => (
  <p role={ok ? "status" : "alert"} className={`flex items-start gap-2 p-3 font-bold ${ok ? "border-2 border-[#0d6b37] bg-[#e7f5ec] text-[#0a5229]" : "border-2 border-[#a30f1d] bg-white text-[#a30f1d]"}`}>
    <Icon name={ok ? "ok" : "warn"} className="mt-0.5 size-5" /><span>{children}</span>
  </p>
);
