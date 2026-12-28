import { and, asc, desc, eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { programs, programVersions, rewards, tiers } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { programConfig } from "./schema";

export async function getActiveProgram(tx: Tx, tenantId: string) {
  const [row] = await tx
    .select({ programId: programs.id, versionId: programVersions.id, config: programVersions.config })
    .from(programs)
    .innerJoin(programVersions, eq(programVersions.programId, programs.id))
    .where(and(eq(programs.tenantId, tenantId), eq(programs.active, true)))
    .orderBy(desc(programVersions.version))
    .limit(1);
  if (!row) throw new AppError("no_program", "This shop has not set up its rewards yet.");
  return { ...row, config: programConfig.parse(row.config) };
}
export const listRewards = (tx: Tx, tenantId: string) =>
  tx.select().from(rewards).where(and(eq(rewards.tenantId, tenantId), eq(rewards.active, true))).orderBy(asc(rewards.cost), asc(rewards.id));
export const listTiers = (tx: Tx, tenantId: string) =>
  tx.select().from(tiers).where(eq(tiers.tenantId, tenantId)).orderBy(asc(tiers.minVisits));
