import { toCsv } from "@/lib/csv";
import { requireOwner } from "@/lib/owner-session";
import { limit } from "@/lib/rate-limit";
import { exportCustomers, manilaToday, SORTS } from "@/modules/reports/queries";

/** Downloads the list shown on the Customers page, with the same search and filter. */
export async function GET(request: Request) {
  const { tenantId, userId, shop } = await requireOwner();
  const p = new URL(request.url).searchParams;
  const search = p.get("q")?.slice(0, 60) || undefined;
  const inactiveDays = [30, 60, 90].find((n) => String(n) === p.get("inactive"));
  const ready = p.get("ready") === "1";
  const sort = SORTS.find((s) => s === p.get("sort"));
  try {
    await limit("export", tenantId, 20, 3600);
  } catch {
    return new Response("Too many downloads. Try again in an hour.", { status: 429 });
  }
  const rows = await exportCustomers(tenantId, { search, inactiveDays, ready, sort }, `owner:${userId}`);
  const day = new Date(manilaToday().getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${shop.slug}-customers-${day}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
