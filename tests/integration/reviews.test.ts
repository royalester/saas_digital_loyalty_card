import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withWallet } from "@/db/with-tenant";
import { removeCustomer } from "@/modules/customers/service";
import { earn, reverse } from "@/modules/loyalty/service";
import { decideReview, deleteMyReview, myReview, publicName, publicReviews, reviewsForOwner, saveMyReview, waitingReviews } from "@/modules/reviews/service";
import { freshDb, key, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb;
beforeAll(async () => { db = await freshDb(); });
const ownerOf = (tenantId: string) => ({ tenantId, userId: crypto.randomUUID() });
const DAY = 86_400_000;
/** A customer who has had one stamp from the staff. */
async function visitor(s: Awaited<ReturnType<typeof makeShop>>) {
  const m = await makeMember(s.shop.id);
  await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() }, new Date(Date.now() - DAY));
  return m;
}

describe("names on reviews", () => {
  it("shows the first name and the last initial only", () => {
    expect(publicName("Ana Maria Reyes")).toBe("Ana R.");
    expect(publicName("  ana   dela cruz ")).toBe("ana C.");
    expect(publicName("Madonna")).toBe("Madonna");
    expect(publicName("   ")).toBe("Customer");
  });
});

describe("writing a review", () => {
  it("needs a real visit that wasn't undone", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id);
    expect(await myReview(m.walletId, m.membershipId)).toEqual({ open: true, canReview: false, review: null });
    await expect(saveMyReview(m.walletId, m.membershipId, { rating: 5 })).rejects.toMatchObject({ code: "review_no_visit" });
    const done = await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() });
    await reverse(s.manager, { membershipId: m.membershipId, entryId: done.entry.id, reason: "Wrong customer", idempotencyKey: key() });
    await expect(saveMyReview(m.walletId, m.membershipId, { rating: 5 })).rejects.toMatchObject({ code: "review_no_visit" });
  });

  it("waits for the owner, then shows publicly with the average", async () => {
    const s = await makeShop("cafe"), a = await visitor(s), b = await visitor(s);
    await saveMyReview(a.walletId, a.membershipId, { rating: 5, body: "Sulit!" });
    await saveMyReview(b.walletId, b.membershipId, { rating: 2, body: "" });
    expect((await myReview(a.walletId, a.membershipId)).review).toMatchObject({ rating: 5, body: "Sulit!", status: "pending", displayName: "Ana" });
    expect((await publicReviews(s.shop.id)).total).toBe(0);
    expect(await waitingReviews(s.shop.id)).toBe(2);

    const owner = ownerOf(s.shop.id);
    const { rows, counts } = await reviewsForOwner(owner, "pending");
    expect(counts).toEqual({ pending: 2, approved: 0, rejected: 0 });
    for (const r of rows) await decideReview(owner, r.id, true);
    const shown = await publicReviews(s.shop.id);
    expect(shown).toMatchObject({ total: 2, average: 3.5, more: false });
    expect(shown.stars.find((x) => x.stars === 5)!.n).toBe(1);
    expect(shown.rows.map((r) => r.body).sort()).toEqual(["", "Sulit!"]);
    expect(Object.keys(shown.rows[0]!).sort()).toEqual(["at", "body", "displayName", "id", "rating"]); // nothing that points to the person

    // Editing sends it back for approval and takes it off the public page.
    await saveMyReview(a.walletId, a.membershipId, { rating: 4, body: "Still good" });
    expect((await publicReviews(s.shop.id)).total).toBe(1);
    const log = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.tenantId, s.shop.id));
    expect(log.map((l) => l.action).filter((a) => a.startsWith("review."))).toEqual(["review.saved", "review.saved", "review.approved", "review.approved", "review.saved"]);
  });

  it("checks what's typed", async () => {
    const s = await makeShop("cafe"), m = await visitor(s);
    await expect(saveMyReview(m.walletId, m.membershipId, { rating: 0 })).rejects.toThrow();
    await expect(saveMyReview(m.walletId, m.membershipId, { rating: 6 })).rejects.toThrow();
    await expect(saveMyReview(m.walletId, m.membershipId, { rating: 4, body: "x".repeat(501) })).rejects.toThrow();
    await saveMyReview(m.walletId, m.membershipId, { rating: "4", body: "  trimmed  " });
    expect((await myReview(m.walletId, m.membershipId)).review).toMatchObject({ rating: 4, body: "trimmed" });
  });
});

describe("who can change what", () => {
  it("only the phone holding the card can write or delete its review", async () => {
    const s = await makeShop("cafe"), m = await visitor(s), stranger = await makeMember(s.shop.id);
    await saveMyReview(m.walletId, m.membershipId, { rating: 5 });
    await expect(saveMyReview(stranger.walletId, m.membershipId, { rating: 1 })).rejects.toMatchObject({ code: "card_missing" });
    await expect(deleteMyReview(stranger.walletId, m.membershipId)).rejects.toMatchObject({ code: "card_missing" });
    expect(await withWallet(stranger.walletId, (tx) => tx.select().from(schema.reviews))).toEqual([]);
    await deleteMyReview(m.walletId, m.membershipId);
    expect((await myReview(m.walletId, m.membershipId)).review).toBeNull();
  });

  it("an owner can't approve another shop's review", async () => {
    const s = await makeShop("cafe"), other = await makeShop("salon"), m = await visitor(s);
    await saveMyReview(m.walletId, m.membershipId, { rating: 5 });
    const [r] = (await reviewsForOwner(ownerOf(s.shop.id), "pending")).rows;
    await expect(decideReview(ownerOf(other.shop.id), r!.id, true)).rejects.toMatchObject({ code: "review_missing" });
    expect((await reviewsForOwner(ownerOf(other.shop.id), "pending")).rows).toEqual([]);
  });

  it("removing the customer removes their review", async () => {
    const s = await makeShop("cafe"), m = await visitor(s), owner = ownerOf(s.shop.id);
    await saveMyReview(m.walletId, m.membershipId, { rating: 5, body: "Love it" });
    await decideReview(owner, (await reviewsForOwner(owner, "pending")).rows[0]!.id, true);
    await removeCustomer(owner, m.membershipId, "The customer asked");
    expect((await publicReviews(s.shop.id)).total).toBe(0);
    expect(await db.select().from(schema.reviews).where(eq(schema.reviews.membershipId, m.membershipId))).toEqual([]);
  });
});
