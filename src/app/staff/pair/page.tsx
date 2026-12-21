import { notFound } from "next/navigation";
import { PairForm } from "../sign-in";
export const metadata = { title: "Connect this phone", referrer: "no-referrer" as const, robots: { index: false } };
export default async function PairPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  if (!code) notFound();
  return <PairForm code={code} />;
}
