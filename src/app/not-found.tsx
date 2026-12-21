import Link from "next/link";
export default function NotFound() {
  return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6"><h1 className="text-3xl font-extrabold">We couldn&apos;t find that page</h1><p>Check the QR code with the shop, or open your saved cards.</p><Link className="font-bold underline" href="/wallet">My cards</Link></main>;
}
