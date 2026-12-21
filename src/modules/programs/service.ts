import { and, desc, eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { programs, programVersions } from "@/db/schema";
import { programConfig, type ProgramConfig } from "./schema";

/**
 * Saves program settings. The same type gets a new version; a different type replaces the
 * program. Balances already earned are never recalculated.
 */
export async function saveProgram(tx: Tx, tenantId: string, input: ProgramConfig) {
  const config = programConfig.parse(input);
  const [current] = await tx.select().from(programs)
    .where(and(eq(programs.tenantId, tenantId), eq(programs.active, true))).for("update");
  let programId = current?.id;
  let version = 1;
  if (current && current.type === config.type) {
    const [last] = await tx.select({ v: programVersions.version }).from(programVersions)
      .where(eq(programVersions.programId, current.id)).orderBy(desc(programVersions.version)).limit(1);
    version = (last?.v ?? 0) + 1;
  } else {
    if (current) await tx.update(programs).set({ active: false }).where(eq(programs.id, current.id));
    const [p] = await tx.insert(programs).values({ tenantId, type: config.type }).returning({ id: programs.id });
    programId = p!.id;
  }
  await tx.insert(programVersions).values({ tenantId, programId: programId!, version, config });
  return { programId: programId!, version };
}
