import type { Metadata } from "next";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Privacy notice" };
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6 text-lg">
      <h1 className="text-4xl font-extrabold">Privacy notice</h1>
      <p className="border-2 p-3 font-bold">Draft. This needs a legal review before {brand.name} opens to the public.</p>
      <p>When you get a card, the shop collects your name, mobile number, and your visits and rewards at that shop. {brand.name} stores this for the shop.</p>
      <p>The shop uses it to run your loyalty card and to help you recover it on a new phone. It sends you offers only if you ticked that box.</p>
      <p>Other shops on {brand.name} can&apos;t see your details. You can ask the shop for a copy of your data, a correction, or deletion.</p>
    </main>
  );
}
