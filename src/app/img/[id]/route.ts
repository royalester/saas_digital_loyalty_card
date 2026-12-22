import { z } from "zod";
import { readImage } from "@/modules/media/service";

/** A new upload gets a new id, so a picture at one address never changes and can be kept for a year. */
export async function GET(_: Request, ctx: RouteContext<"/img/[id]">) {
  const id = z.uuid().safeParse((await ctx.params).id);
  const data = id.success ? await readImage(id.data) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" },
  });
}
