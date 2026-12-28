import "server-only";
import { and, eq, ne } from "drizzle-orm";
import sharp from "sharp";
import { systemDb } from "@/db/client";
import { shopImages, tenants } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { audit } from "@/modules/audit/service";
import { AppError } from "@/lib/errors";
import { assertFeature } from "@/modules/billing/entitlements";

export type ImageKind = "logo" | "photo";
export const MAX_UPLOAD = 5 * 1024 * 1024;
const size: Record<ImageKind, number> = { logo: 512, photo: 1600 };
const urlKey = { logo: "logoUrl", photo: "photoUrl" } as const;

/** Only these, checked by their first bytes. SVG and other formats that can carry scripts or links never reach the decoder. */
function isPhotoFormat(b: Uint8Array) {
  const at = (i: number, s: string) => [...s].every((c, j) => b[i + j] === c.charCodeAt(0));
  return (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (b[0] === 0x89 && at(1, "PNG")) || (at(0, "RIFF") && at(8, "WEBP")) || at(0, "GIF8");
}

/** Turns an uploaded picture upright, shrinks it and saves it again as WebP. Re-saving drops hidden details such as GPS location. */
export async function prepareImage(kind: ImageKind, input: Uint8Array) {
  if (input.byteLength > MAX_UPLOAD) throw new AppError("too_big", "That picture is too large. Choose one under 5 MB.");
  if (!isPhotoFormat(input)) throw new AppError("not_image", "Choose a JPG, PNG or WebP picture.");
  try {
    const { data, info } = await sharp(input, { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate()
      .resize({ width: size[kind], height: size[kind], fit: "inside", withoutEnlargement: true })
      .webp({ quality: kind === "logo" ? 90 : 80 })
      .toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(data), width: info.width, height: info.height };
  } catch {
    throw new AppError("not_image", "We couldn't read that picture. Try another one.");
  }
}

/** Replaces the shop's logo or photo. The old picture is deleted in the same step. */
export async function setShopImage(o: { tenantId: string; userId: string }, kind: ImageKind, input: Uint8Array) {
  const img = await prepareImage(kind, input);
  return withTenant(o.tenantId, async (tx) => {
    // The logo is on every plan. Removing either picture always works.
    if (kind === "photo") await assertFeature(tx, o.tenantId, "designs");
    const [row] = await tx.insert(shopImages).values({ tenantId: o.tenantId, kind, ...img }).returning({ id: shopImages.id });
    const url = `/img/${row!.id}`;
    await tx.delete(shopImages).where(and(eq(shopImages.tenantId, o.tenantId), eq(shopImages.kind, kind), ne(shopImages.id, row!.id)));
    const [shop] = await tx.select({ options: tenants.themeOptions }).from(tenants).where(eq(tenants.id, o.tenantId));
    await tx.update(tenants).set({ themeOptions: { ...shop!.options, [urlKey[kind]]: url } }).where(eq(tenants.id, o.tenantId));
    await audit(tx, o.tenantId, `owner:${o.userId}`, `design.${kind}_changed`);
    return url;
  });
}

export const removeShopImage = (o: { tenantId: string; userId: string }, kind: ImageKind) => withTenant(o.tenantId, async (tx) => {
  await tx.delete(shopImages).where(and(eq(shopImages.tenantId, o.tenantId), eq(shopImages.kind, kind)));
  const [shop] = await tx.select({ options: tenants.themeOptions }).from(tenants).where(eq(tenants.id, o.tenantId));
  const options = { ...shop!.options };
  delete options[urlKey[kind]];
  await tx.update(tenants).set({ themeOptions: options }).where(eq(tenants.id, o.tenantId));
  await audit(tx, o.tenantId, `owner:${o.userId}`, `design.${kind}_removed`);
});

/** Public: anyone who opens a shop's page sees its logo and photo. */
export async function readImage(id: string) {
  const db = await systemDb();
  const [row] = await db.select({ data: shopImages.data }).from(shopImages).where(eq(shopImages.id, id));
  return row?.data ?? null;
}
