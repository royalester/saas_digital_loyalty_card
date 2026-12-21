import { loadCard } from "@/app/wallet/[id]/load";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const card = await loadCard((await params).id);
  return Response.json(card ?? { error: "not_found" }, { status: card ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}
