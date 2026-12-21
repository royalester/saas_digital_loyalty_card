import { sql } from "drizzle-orm";
import { systemDb } from "@/db/client";
import { rateLimits } from "@/db/schema";
import { AppError } from "./errors";
import { hashSecret } from "./tokens";

/** Fixed window counter in Postgres. Swap for Redis here if traffic ever needs it. */
export async function limit(action: string, who: string, max: number, seconds: number) {
  const db = await systemDb();
  const expired = sql`${rateLimits.windowStart} < now() - make_interval(secs => ${seconds}::int)`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key: `${action}:${hashSecret(who)}`, windowStart: sql`now()`, count: 1 })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${expired} then now() else ${rateLimits.windowStart} end`,
      },
    })
    .returning({ count: rateLimits.count });
  if (row!.count > max) throw new AppError("rate_limited", "Too many tries. Please wait a few minutes.");
}
