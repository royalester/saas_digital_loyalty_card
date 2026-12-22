import { currentAdmin } from "@/lib/admin-session";
import { paymentProof } from "@/modules/admin/service";

/** Receipts can show names and account numbers, so only a fully signed-in admin can open them, and nothing caches them. */
export async function GET(_: Request, ctx: RouteContext<"/admin/proof/[id]">) {
  const a = await currentAdmin();
  if (!a || a === "verify") return new Response("Not found", { status: 404 });
  const data = await paymentProof((await ctx.params).id).catch(() => null);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data as Uint8Array<ArrayBuffer>, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "Content-Security-Policy": "default-src 'none'" } });
}
