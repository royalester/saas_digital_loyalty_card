import type { ReactNode } from "react";
import { brand } from "@/config/brand";
export const Frame = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 p-6"><p className="font-bold">{brand.name}</p><h1 className="text-4xl font-extrabold leading-tight">{title}</h1>{children}</main>
);
