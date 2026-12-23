import { timingSafeEqual } from "node:crypto";
import { anonymiseInactive } from "@/modules/customers/service";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Daily clean-up promised in the Privacy notice: erases cards with no visit for the retention period,
 * expired phone sign-ins and old rate-limit counters. Vercel Cron calls it with the CRON_SECRET bearer token.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const done = await anonymiseInactive();
  console.log("retention", done);
  return Response.json(done, { headers: { "Cache-Control": "no-store" } });
}
