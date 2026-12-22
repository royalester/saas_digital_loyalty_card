import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { prepareImage, readImage, removeShopImage, setShopImage } from "@/modules/media/service";
import * as owners from "@/modules/owners/service";
import { freshDb, makeShop, type TestDb } from "./helpers";

let db: TestDb, a: Awaited<ReturnType<typeof makeShop>>, b: typeof a;
const owner = (s: typeof a) => ({ userId: crypto.randomUUID(), tenantId: s.shop.id });
const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#d3202b" } });
const options = async (s: typeof a) => (await db.select().from(schema.tenants).where(eq(schema.tenants.id, s.shop.id)))[0]!.themeOptions;
const idOf = (url: string) => url.split("/").at(-1)!;
beforeAll(async () => { db = await freshDb(); [a, b] = [await makeShop("cafe"), await makeShop("cafe")]; });

describe("preparing a picture", () => {
  it("shrinks a large phone photo, turns it upright and removes its location", async () => {
    const photo = await picture(4000, 3000).withExif({ IFD0: { Make: "Phone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "14/1 35/1 0/1" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const before = await sharp(photo).metadata();
    expect([before.orientation, before.exif?.includes("GPS") || before.exif !== undefined]).toEqual([6, true]);
    const out = await prepareImage("photo", photo);
    const meta = await sharp(out.data).metadata();
    expect([meta.format, out.width, out.height]).toEqual(["webp", 1200, 1600]); // turned upright
    expect([meta.exif, meta.xmp, meta.icc]).toEqual([undefined, undefined, undefined]);
  });
  it("keeps small logos small and see-through ones see-through", async () => {
    const logo = await sharp({ create: { width: 200, height: 100, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    const out = await prepareImage("logo", logo);
    expect([out.width, out.height, (await sharp(out.data).metadata()).hasAlpha]).toEqual([200, 100, true]);
    expect((await prepareImage("logo", await picture(3000, 3000).png().toBuffer())).width).toBe(512);
  });
  it.each([
    ["an SVG", Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><image href="file:///etc/passwd"/></svg>`)],
    ["a web page", Buffer.from("<html><script>alert(1)</script></html>")],
    ["an empty file", Buffer.alloc(0)],
    ["a broken JPG", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])],
  ])("refuses %s", async (_, bad) => {
    await expect(prepareImage("logo", bad)).rejects.toMatchObject({ code: "not_image" });
  });
  it("refuses files over 5 MB", async () => {
    await expect(prepareImage("photo", Buffer.alloc(5 * 1024 * 1024 + 1, 0xff))).rejects.toMatchObject({ code: "too_big" });
  });
});

describe("a shop's pictures", () => {
  it("replace the old one, stay with their own shop and survive design changes", async () => {
    const first = await setShopImage(owner(a), "logo", await picture(300, 300).png().toBuffer());
    const second = await setShopImage(owner(a), "logo", await picture(300, 300).jpeg().toBuffer());
    expect(await readImage(idOf(first))).toBeNull();
    expect((await sharp(await readImage(idOf(second)) as Uint8Array).metadata()).format).toBe("webp");
    await owners.updateDesign(owner(a), { name: "Renamed", themeId: "resibo", accent: "#112233" });
    expect(await options(a)).toEqual({ logoUrl: second, accent: "#112233" });
    expect(await options(b)).toEqual({});
    const seen = await withTenant(b.shop.id, (tx) => tx.select({ id: schema.shopImages.id }).from(schema.shopImages));
    expect(seen).toEqual([]);
    await expect(withTenant(b.shop.id, (tx) => tx.insert(schema.shopImages).values({ tenantId: a.shop.id, kind: "logo", data: new Uint8Array([1]), width: 1, height: 1 }))).rejects.toThrow();
  });
  it("can be removed, picture and all", async () => {
    const photo = await setShopImage(owner(a), "photo", await picture(800, 600).jpeg().toBuffer());
    await removeShopImage(owner(a), "photo");
    expect(await readImage(idOf(photo))).toBeNull();
    expect(await options(a)).not.toHaveProperty("photoUrl");
    expect(await options(a)).toHaveProperty("logoUrl");
  });
});
