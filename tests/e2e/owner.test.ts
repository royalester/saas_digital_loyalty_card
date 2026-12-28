import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import sharp from "sharp";
import { confirmDialog, findAtCounter, newPage, pin } from "./helpers";

test("owner sets up a shop, a customer joins and claims a reward", async ({ browser }) => {
  test.setTimeout(120_000); // It walks through every dashboard page and prints six posters.
  const errors: string[] = [];
  const open = async (width?: number) => {
    const p = await newPage(browser, width ? { viewport: { width, height: 900 }, isMobile: false } : {});
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    return p;
  };
  const owner = await open(1200);
  await owner.goto("/dashboard");
  await expect(owner).toHaveURL(/sign-in/);
  await owner.goto("/demo");
  await owner.locator("li", { hasText: "Kape Kanto" }).getByRole("button", { name: "Open as owner" }).click();
  await expect(owner.getByRole("heading", { name: "Latest activity" })).toBeVisible();
  await owner.screenshot({ path: "test-results/owner-overview.png", fullPage: true });

  await owner.getByRole("link", { name: "Rewards", exact: true }).click();
  await owner.getByText("Stamps per quantity").click();
  await owner.getByLabel("What do you count?").fill("cup");
  await owner.getByRole("button", { name: "Save" }).click();
  await expect(owner.getByText("Saved. New visits use these settings.")).toBeVisible();
  const add = owner.locator("form", { has: owner.getByRole("button", { name: "Add reward" }) });
  await add.getByLabel("Reward", { exact: true }).fill("Free cookie");
  await add.getByLabel("Cost in stamps").fill("5");
  await owner.getByRole("button", { name: "Add reward" }).click();
  await expect(owner.getByText("Reward added.")).toBeVisible();
  await owner.screenshot({ path: "test-results/owner-rewards.png", fullPage: true });

  await owner.getByRole("link", { name: "Card design" }).click();
  await owner.getByText("Resibo").click();
  // A wide logo with a white background, and a large phone photo lying on its side.
  const logo = await sharp({ create: { width: 600, height: 300, channels: 3, background: "#fff" } }).composite([{ input: { create: { width: 400, height: 200, channels: 3, background: "#0b6e4f" } } }]).png().toBuffer();
  const photo = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#b0643a" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  await owner.getByLabel("Logo: choose a picture").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await expect(owner.getByRole("img", { name: "Current logo" })).toBeVisible();
  await owner.getByLabel("Shop photo: choose a picture").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(owner.getByRole("img", { name: "Current photo" })).toBeVisible();
  await expect(owner.locator(".preview .hd img")).toBeVisible();
  await owner.screenshot({ path: "test-results/owner-design.png", fullPage: true });
  await owner.getByLabel("Logo: choose a picture").setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await expect(owner.getByRole("alert").filter({ hasText: "Choose a JPG, PNG or WebP picture." })).toBeVisible();
  await owner.getByText("Karatula").click();
  await owner.getByRole("button", { name: "Save design" }).click();
  await expect(owner.getByText(/^Saved\. Customers/)).toBeVisible();

  await owner.getByRole("link", { name: "Team" }).click();
  await owner.getByLabel("Name", { exact: true }).fill("Bea");
  await owner.getByLabel("4-digit PIN").fill("9876");
  await owner.getByRole("button", { name: "Add person" }).click();
  await expect(owner.getByText("Added.")).toBeVisible();
  await owner.getByLabel("Phone name").fill("Counter phone");
  await owner.getByRole("button", { name: "Connect a phone" }).click();
  const pair = await owner.getByRole("link", { name: "Connect it here" }).getAttribute("href");

  const customer = await open();
  await customer.goto("/s/kape-kanto");
  await customer.getByLabel("Pangalan").fill("Carlo");
  await customer.getByLabel("Mobile number").fill("09175550177");
  await customer.locator("[name=privacy]").check();
  await customer.getByRole("button", { name: "Kunin ang card" }).click();
  await customer.waitForURL(/\/wallet\//);

  const staff = await open();
  await staff.goto(pair!);
  await staff.getByRole("button", { name: "Connect this phone" }).click();
  await staff.getByRole("button", { name: "Bea" }).click();
  await pin(staff, "9876");
  await findAtCounter(staff, "carlo", "Carlo");
  await staff.locator("[name=amount]").fill("6");
  await staff.getByRole("button", { name: "Add stamp" }).click();
  await expect(staff.getByTestId("balance")).toHaveText("6");
  await staff.getByRole("button", { name: "Back to Carlo" }).click();
  const show = customer.getByRole("button", { name: "Show to staff: Free cookie" });
  await expect(show).toBeVisible({ timeout: 15_000 });
  await show.click();
  await customer.screenshot({ path: "test-results/reward.png", fullPage: true });
  await staff.getByRole("button", { name: "Give Free cookie" }).click();
  await confirmDialog(staff, "Give Free cookie");
  await expect(staff.getByTestId("balance")).toHaveText("1");

  await owner.goto("/dashboard");
  await expect(owner.getByText("claimed Free cookie")).toBeVisible();
  await owner.goto("/dashboard/customers?q=carlo");
  await expect(owner.getByText("0917 555 0177")).toBeVisible();
  const [file] = await Promise.all([owner.waitForEvent("download"), owner.getByRole("link", { name: "Download CSV" }).click()]);
  expect(file.suggestedFilename()).toMatch(/^kape-kanto-customers-\d{4}-\d\d-\d\d\.csv$/);
  const csv = readFileSync((await file.path())!, "utf8");
  expect(csv.split("\r\n").slice(0, 2)).toEqual(["\uFEFFName,Mobile number,Stamps,Joined,Last visit,Agreed to offers", expect.stringMatching(/^Carlo,0917 555 0177,1,\d{4}-\d\d-\d\d,\d{4}-\d\d-\d\d,(Yes|No)$/)]);
  const stranger = await (await browser.newContext()).request.get("/dashboard/customers/export", { maxRedirects: 0 });
  expect([stranger.status(), stranger.headers().location]).toEqual([307, "/dashboard/sign-in"]);

  await owner.getByRole("link", { name: "Team" }).click();
  await owner.locator("li", { hasText: "Bea" }).getByRole("button", { name: "Remove" }).click();
  await confirmDialog(owner, "Remove");
  await expect(owner.locator("li", { hasText: "Bea" })).toHaveCount(0);
  await staff.reload();
  await expect(staff.getByText("Who's at the counter?")).toBeVisible();

  // Every design prints on one A5 page with nothing cut off, and its QR code opens the shop.
  const print = await open(559);
  await print.emulateMedia({ media: "print" });
  await print.setViewportSize({ width: 559, height: 794 });
  const poster = async (slug: string, name = slug) => {
    await print.goto("/poster/" + slug);
    await print.evaluate(() => document.fonts.ready);
    const cut = await print.locator(".scr").evaluate((el) => [el, ...el.querySelectorAll(".sky, .pap, .bod")].filter((e) => e.scrollHeight > e.clientHeight + 10 || e.getBoundingClientRect().bottom > 796).map((e) => `${e.className} ${e.scrollHeight}/${e.clientHeight}`));
    expect(cut, slug).toEqual([]);
    const png = PNG.sync.read(await print.locator(".qr").screenshot());
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(`http://localhost:${process.env.E2E_PORT ?? "3100"}/s/${slug}`);
    const pdf = await print.pdf({ preferCSSPageSize: true, printBackground: true, path: `test-results/poster-${slug}.pdf` });
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g), slug).toHaveLength(1);
    expect(await print.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0)), name).toBe(true);
  };
  for (const slug of ["kape-kanto", "labada-express", "salon-amihan"]) await poster(slug);
  // The shop with a logo and photo, printed in every design.
  for (const design of ["Resibo", "Linya", "Karatula"]) {
    await owner.goto("/dashboard/design");
    await owner.getByText(design, { exact: true }).click();
    await owner.getByRole("button", { name: "Save design" }).click();
    await expect(owner.getByText(/^Saved\. Customers/)).toBeVisible();
    await poster("kape-kanto", `kape-kanto in ${design}`);
    await print.screenshot({ path: `test-results/poster-logo-${design.toLowerCase()}.png` });
  }
  await expect(print.locator(".plate img")).toBeVisible();
  // On the phone card the logo sits on the painted sign.
  await customer.goto(customer.url());
  const src = await customer.locator(".sign image").getAttribute("href");
  const served = await print.request.get(src!);
  expect([served.status(), served.headers()["content-type"], served.headers()["cache-control"]]).toEqual([200, "image/webp", "public, max-age=31536000, immutable"]);
  expect((await sharp(await served.body()).metadata()).exif).toBeUndefined();
  const phone = await open(360);
  await phone.goto("/demo");
  await phone.locator("li", { hasText: "Kape Kanto" }).getByRole("button", { name: "Open as owner" }).click();
  for (const tab of ["", "/rewards", "/design", "/customers", "/team"]) {
    await phone.goto("/dashboard" + tab);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(360);
  }
  expect(errors).toEqual([]);
});
