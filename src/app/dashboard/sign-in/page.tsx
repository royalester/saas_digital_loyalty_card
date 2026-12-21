import Link from "next/link";
import { connection } from "next/server";
import { samplesAllowed } from "@/modules/tenants/samples";

export const metadata = { title: "Owner sign in" };
export default async function SignIn() {
  await connection();
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
      <h1 className="text-4xl font-extrabold">Owner sign in</h1>
      <p className="text-lg">Owner accounts are being set up. Please check back soon.</p>
      {samplesAllowed() && <Link className="font-bold underline" href="/demo">Open a sample shop as its owner</Link>}
    </main>
  );
}
