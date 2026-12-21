import type { Tx } from "@/db/client";
import { auditLogs } from "@/db/schema";

export const audit = (tx: Tx, tenantId: string, actor: string, action: string, detail: Record<string, unknown> = {}) =>
  tx.insert(auditLogs).values({ tenantId, actor, action, detail });
