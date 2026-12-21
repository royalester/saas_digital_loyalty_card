import Link from "next/link";
import { brand } from "@/config/brand";

/** Checked at build time, so the link never appears on the live site. */
const local = process.env.NODE_ENV !== "production";

export default function Home() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 p-6">
      <h1 className="text-5xl font-extrabold">{brand.name}</h1>
      <p className="text-xl">{brand.tagline}</p>
      <div className="flex flex-wrap gap-3">
        <Link className="bg-[#d3202b] px-5 py-3 text-lg font-bold text-white" href="/wallet">My cards</Link>
        <Link className="border-2 px-5 py-3 text-lg font-bold" href="/staff">Staff sign in</Link>
        <Link className="border-2 px-5 py-3 text-lg font-bold" href="/dashboard">Owner sign in</Link>
        {local && <Link className="border-2 px-5 py-3 text-lg font-bold" href="/demo">Try the sample shops</Link>}
      </div>
    </main>
  );
}
