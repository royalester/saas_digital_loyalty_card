"use client";
import { usePathname } from "next/navigation";
import { SearchBox, type Hit } from "@/components/ui/search";
import type { Result } from "@/lib/action";

/** Owners may search with a single letter or digit; they see their own customer list anyway. */
const enough = (q: string) => q.trim().length >= 1;
/** Hidden on the Customers list, which has its own search box, so there's never two. */
export function OwnerSearch({ label, placeholder, find }: { label: string; placeholder: string; find: (q: string) => Promise<Result<Hit[]>> }) {
  if (usePathname() === "/dashboard/customers") return null;
  return <SearchBox label={label} placeholder={placeholder} find={find} enough={enough} shortcut tour="search" />;
}
