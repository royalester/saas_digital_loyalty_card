import "server-only";
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { systemDb } from "@/db/client";
import { balances, branches, consents, ledgerEntries, memberships, paymentSubmissions, platformSettings, reviews, staff, tenantUsers, wallets, walletSessions } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { SAMPLE_ADMIN } from "@/lib/admin-session";
import { hashSecret, newSecret } from "@/lib/tokens";
import { approvePayment, submitPayment } from "@/modules/billing/service";
import { PRIVACY_NOTICE_VERSION, WALLET_SECONDS } from "@/modules/customers/service";
import { getActiveProgram, listRewards } from "@/modules/programs/queries";
import { publicName } from "@/modules/reviews/service";
import { ensureSamples, samplesAllowed } from "./samples";

/**
 * Made-up customers and two months of visits for the local sample shops, so every screen has something to show.
 * Local database only: it refuses to run beside real shops.
 */
const DAY = 86_400_000;
export const SAMPLE_CUSTOMER_PHONE = "+639178000001"; // Ana Reyes, who has a card at every sample shop
const names = ["Ana Reyes", "Mark Santos", "Joy Dela Cruz", "Paolo Garcia", "Liza Mendoza", "Carlo Bautista", "Bea Villanueva", "Jun Ramos", "Mae Castillo", "Rico Aquino",
  "Grace Flores", "Nico Torres", "Pia Navarro", "Leo Pascual", "Tin Gonzales", "Migs Rivera", "Kat Domingo", "Ben Salazar", "Rose Manalo", "Jomar Cruz",
  "Ella Fernandez", "Dan Ocampo", "Shai Lopez", "Toni Mercado", "Gab Soriano", "Ivy Valdez", "Rey Padilla", "Cha Yap", "Lito Gutierrez", "Nina Robles"];

/** Made-up reviews, in the mix of English and Taglish real customers write. */
const sampleReviews = {
  good: ["Sulit! Mabait ang staff at mabilis.", "My go-to every week. Love that I don't need a paper card anymore.", "Laging malinis at maayos. Babalik ako.", "Friendly staff, and the free reward came faster than I thought.", "Ang dali ng card, scan lang sa phone.", ""],
  mixed: ["Okay naman, pero medyo matagal maghintay kapag weekend.", "Good service but a bit pricey.", "Medyo crowded sa hapon. Okay ang staff."],
};

/** Same "random" numbers every time, so the sample looks the same on every computer. */
function seeded(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export async function sampleActivityFilled() {
  if (!samplesAllowed()) return false;
  const db = await systemDb();
  return (await db.$count(memberships, eq(memberships.phone, SAMPLE_CUSTOMER_PHONE))) > 0;
}

export async function fillSampleActivity(now = new Date()) {
  if (!samplesAllowed()) throw new Error("Sample activity is only for the local database.");
  if (await sampleActivityFilled()) return;
  const db = await systemDb();
  const shops = await ensureSamples();
  const [ana] = await db.insert(wallets).values({}).returning();

  for (const [index, shop] of shops.entries()) {
    const rand = seeded(index + 7), pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]!;
    // Reviews use their own numbers, so adding them left every other sample customer as it was.
    const rr = seeded(index + 101), choose = <T,>(xs: T[]) => xs[Math.floor(rr() * xs.length)]!;
    await withTenant(shop.id, async (tx) => {
      const program = await getActiveProgram(tx, shop.id);
      const [reward] = await listRewards(tx, shop.id);
      const people = await tx.select({ id: staff.id }).from(staff).where(eq(staff.tenantId, shop.id));
      const [branch] = await tx.select({ id: branches.id }).from(branches).where(eq(branches.tenantId, shop.id));
      const c = program.config;
      for (const [n, name] of names.entries()) {
        const joined = new Date(now.getTime() - (n === 0 ? 50 : 3 + rand() * 72) * DAY);
        const [m] = await tx.insert(memberships).values({ tenantId: shop.id, name, phone: n === 0 ? SAMPLE_CUSTOMER_PHONE : `+6391780${index + 1}${String(n).padStart(4, "0")}`, walletId: n === 0 ? ana!.id : null, createdAt: joined }).returning({ id: memberships.id });
        await tx.insert(consents).values([{ tenantId: shop.id, membershipId: m!.id, kind: "privacy", noticeVersion: PRIVACY_NOTICE_VERSION, grantedAt: joined },
          ...(rand() < 0.6 ? [{ tenantId: shop.id, membershipId: m!.id, kind: "marketing" as const, noticeVersion: PRIVACY_NOTICE_VERSION, grantedAt: joined }] : [])]);
        // Regulars, occasional visitors, and some who stopped coming a month or more ago.
        const quiet = n % 5 === 3, visits = n === 0 ? 7 : quiet ? 1 + Math.floor(rand() * 4) : Math.floor(rand() * 13);
        const until = quiet ? now.getTime() - (32 + rand() * 30) * DAY : now.getTime();
        const times = Array.from({ length: visits }, () => joined.getTime() + rand() * Math.max(0, until - joined.getTime())).sort();
        if (n % 9 === 1 && !quiet) times.push(now.getTime() - rand() * 3 * 3_600_000); // a few visits today
        let units = 0, last: Date | null = null;
        const rows: (typeof ledgerEntries.$inferInsert)[] = [];
        for (const t of times) {
          const at = new Date(t);
          const qty = c.type === "quantity_stamp" ? Math.round((c.unitLabel === "kg" ? 5 + rand() * 12 : 1 + Math.floor(rand() * 3)) * 1000) : null;
          const amount = c.type === "spend_points" ? (300 + Math.floor(rand() * 22) * 100) * 100 : null;
          const earned = c.type === "visit_stamp" ? c.stampsPerVisit : c.type === "quantity_stamp" ? Math.floor(qty! / c.milliPerStamp) : Math.floor(amount! / c.centavosPerPoint);
          if (!earned) continue;
          const by = pick(people).id;
          rows.push({ tenantId: shop.id, membershipId: m!.id, kind: "earn", units: earned, quantityMilli: qty, amountCentavos: amount, programVersionId: program.versionId, staffId: by, branchId: branch!.id, idempotencyKey: crypto.randomUUID(), createdAt: at });
          units += earned; last = at;
          if (reward && units >= reward.cost && rand() < 0.7) {
            rows.push({ tenantId: shop.id, membershipId: m!.id, kind: "redeem", units: -reward.cost, rewardId: reward.id, staffId: by, branchId: branch!.id, idempotencyKey: crypto.randomUUID(), createdAt: new Date(t + 60_000) });
            units -= reward.cost;
          }
        }
        if (rows.length) await tx.insert(ledgerEntries).values(rows);
        // About a third of visitors leave a review; most are approved and a few wait for the owner. Ana has none, so you can write one.
        if (n > 0 && last && rr() < 0.35) {
          const rating = choose([5, 5, 5, 4, 4, 4, 3, 2]);
          await tx.insert(reviews).values({ tenantId: shop.id, membershipId: m!.id, rating, body: choose(sampleReviews[rating >= 4 ? "good" : "mixed"]), displayName: publicName(name), status: rr() < 0.75 ? "approved" : "pending", createdAt: last, updatedAt: last });
        }
        await tx.insert(balances).values({ membershipId: m!.id, tenantId: shop.id, units, lastEarnedAt: last });
      }
    });
  }

  // Billing for the admin panel: Kape Kanto stays on its trial, Labada Express has a payment waiting, Salon Amihan pays.
  await db.insert(platformSettings).values({ key: "payment", value: { gcashName: "Sample Name (local only)", gcashNumber: "0900 000 0000", bankName: "", bankAccountName: "", bankAccountNumber: "", note: "Sample details. Enter your real ones in the admin panel online." } }).onConflictDoNothing();
  const receipt = (ref: string, amount: string) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="540" height="900"><rect width="540" height="900" fill="#0a5bd8"/><rect x="30" y="120" width="480" height="560" rx="16" fill="#fff"/><text x="270" y="80" font-family="Arial" font-size="40" fill="#fff" text-anchor="middle" font-weight="bold">Sent via GCash</text><text x="270" y="240" font-family="Arial" font-size="56" text-anchor="middle" font-weight="bold">${amount}</text><text x="270" y="330" font-family="Arial" font-size="26" text-anchor="middle">To: Sample Name (local only)</text><text x="270" y="420" font-family="Arial" font-size="26" text-anchor="middle">Ref No. ${ref}</text><text x="270" y="600" font-family="Arial" font-size="22" fill="#888" text-anchor="middle">SAMPLE RECEIPT, NOT REAL</text></svg>`)).png().toBuffer();
  const owner = async (tenantId: string) => ({ tenantId, userId: (await db.select({ u: tenantUsers.userId }).from(tenantUsers).where(eq(tenantUsers.tenantId, tenantId)))[0]!.u });
  const [, labada, salon] = shops;
  const done = await db.select({ id: paymentSubmissions.id }).from(paymentSubmissions).where(and(eq(paymentSubmissions.tenantId, salon!.id)));
  if (!done.length) {
    const paid = await submitPayment(await owner(salon!.id), { planId: "starter", months: "1", method: "gcash", reference: "9001 234 5678" }, await receipt("9001 234 5678", "₱399.00"));
    await approvePayment(SAMPLE_ADMIN.userId, paid, new Date(now.getTime() - 20 * DAY));
    await submitPayment(await owner(labada!.id), { planId: "pro", months: "3", method: "gcash", reference: "9002 345 6789" }, await receipt("9002 345 6789", "₱2,397.00"));
  }
}

/** Opens Ana Reyes's cards on this browser, like scanning in as her. */
export async function sampleCustomerSession() {
  if (!samplesAllowed()) throw new Error("Not available.");
  const db = await systemDb();
  const [m] = await db.select({ walletId: memberships.walletId }).from(memberships).where(eq(memberships.phone, SAMPLE_CUSTOMER_PHONE));
  if (!m?.walletId) return null;
  const token = newSecret();
  await db.insert(walletSessions).values({ walletId: m.walletId, tokenHash: hashSecret(token), expiresAt: new Date(Date.now() + WALLET_SECONDS * 1000) });
  return token;
}
