import { isNull } from "drizzle-orm";
import { memberships } from "@/db/schema";

/** Cards still linked to a person. Removed customers stay in the visit history but are never listed, searched or counted. */
export const liveMember = () => isNull(memberships.removedAt);
