import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { isOn } from "@/config/features";
import { reminderOf } from "@/config/reminders";
import { DAYS, hasInfo, MAX_SERVICES, type Hours, type ShopInfo } from "@/config/shop-info";
import type { Tx } from "@/db/client";
import { balances, memberships, tenants } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { assertFeature, hasFeature, shopAccess } from "@/modules/billing/entitlements";

type Owner = { tenantId: string; userId: string };
const words = (max: number) => z.string().trim().max(max).default("");
/** Only https links, so a shop's page can never carry a script or a fake scheme. */
const link = (label: string) => words(300).transform((s, ctx) => {
  if (!s) return "";
  const full = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s.replace(/^http:/i, "https:") : `https://${s}`;
  const url = URL.canParse(full) ? new URL(full) : null;
  if (url?.protocol === "https:" && url.hostname.includes(".") && !url.username) return url.href;
  ctx.addIssue({ code: "custom", message: `${label} doesn't look like a web address.` });
  return z.NEVER;
});
const form = z.object({
  hoursNote: words(120), address: words(160),
  phone: words(30).refine((s) => !s || /^\+?[\d\s().-]{7,20}$/.test(s), "Enter the shop's number using digits only."),
  email: words(100).refine((s) => !s || z.email().safeParse(s).success, "Enter a valid email address."),
  link: link("The Facebook or website link"), map: link("The map link"),
});
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Set an opening and closing time for each open day.");

/** Reads the owner's form. Rows without a service name are skipped. */
export function parseInfo(f: FormData): ShopInfo {
  const text = (k: string) => String(f.get(k) ?? "");
  const plain = form.parse({ hoursNote: text("hoursNote"), address: text("address"), phone: text("phone"), email: text("email"), link: text("link"), map: text("map") });
  const [names, prices, notes] = ["serviceName", "servicePrice", "serviceNote"].map((k) => f.getAll(k).map((v) => String(v).trim()));
  const services = names!.map((name, i) => ({ name, price: prices![i] ?? "", note: notes![i] ?? "" })).filter((s) => s.name || s.price || s.note);
  if (services.length > MAX_SERVICES) throw new AppError("input", `List up to ${MAX_SERVICES} services.`);
  for (const s of services) {
    if (!s.name) throw new AppError("input", "Enter a name for each service, or remove the empty row.");
    if (s.name.length > 60 || s.price.length > 30 || s.note.length > 80) throw new AppError("input", "One of the services is too long. Shorten it and save again.");
  }
  const hours: Hours = {};
  for (const d of DAYS) if (f.get(`open-${d}`) === "on") hours[d] = [time.parse(text(`from-${d}`)), time.parse(text(`to-${d}`))];
  return {
    ...(services.length && { services }), ...(Object.keys(hours).length && { hours }),
    ...Object.fromEntries(Object.entries(plain).filter(([, v]) => v)),
  };
}
export const saveInfo = (o: Owner, info: ShopInfo) => withTenant(o.tenantId, async (tx) => {
  await assertFeature(tx, o.tenantId, "details");
  await tx.update(tenants).set({ info }).where(eq(tenants.id, o.tenantId));
  await audit(tx, o.tenantId, `owner:${o.userId}`, "details.saved", { services: info.services?.length ?? 0 });
});
const read = async (tx: Tx, tenantId: string) => (await tx.select({ info: tenants.info, reminder: tenants.reminder, name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)))[0]!;
export const ownInfo = (tenantId: string) => withTenant(tenantId, async (tx) => (await read(tx, tenantId)).info);

/** For the join page: null when there is nothing to show. */
export const publicInfo = (tenantId: string) => withTenant(tenantId, async (tx) => {
  const { info } = await read(tx, tenantId);
  return hasInfo(info) && (await hasFeature(tx, tenantId, "details")) ? info : null;
});

/** For a customer's own card: the shop's details, and how long they've been away if the shop reminds people. */
export async function cardExtras(tx: Tx, membershipId: string, now = new Date()) {
  const [m] = await tx.select({ tenantId: memberships.tenantId, last: balances.lastEarnedAt }).from(memberships)
    .innerJoin(balances, eq(balances.membershipId, memberships.id)).where(and(eq(memberships.id, membershipId), isNull(memberships.removedAt)));
  if (!m) return null;
  const [shop, access] = [await read(tx, m.tenantId), await shopAccess(tx, m.tenantId)];
  const reminder = reminderOf(shop.reminder);
  const away = m.last ? Math.floor((now.getTime() - m.last.getTime()) / 86_400_000) : 0;
  return {
    shop: shop.name, info: isOn(access.details) && hasInfo(shop.info) ? shop.info : null,
    away: isOn(access.reminders) && reminder.on && away >= reminder.days ? away : null,
  };
}
