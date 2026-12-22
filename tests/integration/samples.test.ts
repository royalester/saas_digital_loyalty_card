import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { overview } from "@/modules/admin/service";
import { billingStatus } from "@/modules/billing/service";
import { customers, overview as shopOverview } from "@/modules/reports/queries";
import { fillSampleActivity, sampleActivityFilled, sampleCustomerSession, SAMPLE_CUSTOMER_PHONE } from "@/modules/tenants/sample-activity";
import { ensureSamples } from "@/modules/tenants/samples";
import { freshDb, type TestDb } from "./helpers";

let db: TestDb;
beforeAll(async () => { db = await freshDb(); });

describe("sample activity", () => {
  it("fills every view with consistent data, once", async () => {
    expect(await sampleActivityFilled()).toBe(false);
    await fillSampleActivity();
    await fillSampleActivity(); // a second click changes nothing
    expect(await db.$count(schema.memberships)).toBe(90);
    // Every balance equals its history, and none is negative.
    const off = await db.execute(sql`select b.membership_id from balances b left join (select membership_id, sum(units) s from ledger_entries group by 1) l on l.membership_id = b.membership_id where b.units <> coalesce(l.s, 0) or b.units < 0`);
    expect(off.rows).toEqual([]);
    const [kape, labada, salon] = await ensureSamples();
    const o = await shopOverview(kape!.id);
    expect([o.members, o.visits > 20, o.redeemed > 0, o.lapsed > 0, o.today > 0]).toEqual([30, true, true, true, true]);
    expect((await customers(kape!.id, { inactiveDays: 30 })).rows.length).toBeGreaterThan(3);
    expect([(await billingStatus(kape!.id)).state, (await billingStatus(labada!.id)).pending?.planId, (await billingStatus(salon!.id)).state]).toEqual(["trial", "pro", "active"]);
    expect((await overview()).pendingPayments).toBe(1);
    // Ana has a card at all three shops, reachable through one browser session.
    const ana = await db.select().from(schema.memberships).where(eq(schema.memberships.phone, SAMPLE_CUSTOMER_PHONE));
    expect(new Set(ana.map((m) => m.walletId)).size).toBe(1);
    expect(ana).toHaveLength(3);
    expect(await sampleCustomerSession()).toMatch(/^[\w-]{40,}$/);
  });
});
