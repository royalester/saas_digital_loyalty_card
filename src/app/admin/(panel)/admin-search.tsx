"use client";
import { SearchBox, type Hit } from "@/components/ui/search";
import type { Result } from "@/lib/action";

export const AdminSearch = ({ label, placeholder, find }: { label: string; placeholder: string; find: (q: string) => Promise<Result<Hit[]>> }) =>
  <SearchBox label={label} placeholder={placeholder} find={find} shortcut tour="search" />;
