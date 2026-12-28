import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { confirmDialog, findAtCounter, newPage, pin } from "./helpers";

const shops = () => JSON.parse(readFileSync(`${process.env.E2E_DB ?? "./.data/e2e"}.json`, "utf8")) as Record<string, { slug: string; pair: string }>;
const shot = (p: Page, name: string) => p.screenshot({ path: `test-results/${name}.png`, fullPage: true });

for (const c of [
  { shop: "cafe", phone: "09175550101", input: null, after: 1, name: "Pangalan", submit: "Kunin ang card" },
  { shop: "laundry", phone: "09175550102", input: "24", after: 3, name: "Name", submit: "Open my card" },
  { shop: "salon", phone: "09175550103", input: "500", after: 10, name: "Name", submit: "Get my card" },
]) {
  test(`${c.shop}: join, earn, live update, undo, move card`, async ({ browser }) => {
    const { slug, pair } = shops()[c.shop]!;
    const customer = await newPage(browser);
    const errors: string[] = [];
    customer.on("pageerror", (e) => errors.push(e.message));

    await customer.goto(`/s/${slug}`);
    await shot(customer, `${c.shop}-join`);
    await customer.getByLabel(c.name, { exact: true }).fill("Ana Reyes");
    await customer.getByLabel("Mobile number").fill(c.phone);
    await customer.locator("[name=privacy]").check();
    await customer.getByRole("button", { name: c.submit }).click();
    await customer.waitForURL(/\/wallet\//);

    const staff = await newPage(browser);
    staff.on("pageerror", (e) => errors.push(e.message));
    await staff.goto(pair);
    await staff.getByRole("button", { name: "Connect this phone" }).click();
    await staff.getByRole("button", { name: "Max" }).click();
    await pin(staff, "2222");
    await findAtCounter(staff, c.phone.slice(-4), "Ana Reyes");
    await expect(staff.getByTestId("balance")).toHaveText("0");
    if (c.input) await staff.locator("[name=amount]").fill(c.input);
    await staff.getByRole("button", { name: /^Add (stamp|points)$/ }).click();
    // A big "Done!" screen with the new balance, then back to the same customer.
    await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible();
    await expect(staff.getByTestId("balance")).toHaveText(String(c.after));
    await shot(staff, `${c.shop}-staff`);
    await staff.getByRole("button", { name: "Back to Ana Reyes" }).click();

    // The customer's open card updates by itself.
    await expect(customer.getByTestId("balance-live")).toContainText(`${c.after} `, { timeout: 15_000 });
    await customer.waitForTimeout(1200);
    await shot(customer, `${c.shop}-card`);
    expect(await customer.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(customer.viewportSize()!.width);

    // The code a camera would see decodes to a valid card code.
    const png = PNG.sync.read(await customer.locator(".qr").screenshot());
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toMatch(/^[\w-]{48}$/);

    // Someone else typing the same number gets nothing.
    const other = await newPage(browser);
    await other.goto(`/s/${slug}`);
    await other.getByLabel(c.name, { exact: true }).fill("X");
    await other.getByLabel("Mobile number").fill(c.phone);
    await other.locator("[name=privacy]").check();
    await other.getByRole("button", { name: c.submit }).click();
    await expect(other.locator(".err")).toContainText("already has a card");
    await other.goto(customer.url());
    await expect(other.getByRole("heading")).toContainText("couldn't find");

    await staff.getByText("Fix a mistake or move card").click();
    await staff.getByRole("button", { name: "Undo" }).first().click();
    await confirmDialog(staff, "Undo", "Wrong amount");
    await expect(staff.getByTestId("balance")).toHaveText("0");
    await staff.getByRole("button", { name: "Back to Ana Reyes" }).click();

    // Staff move the card to a new phone, and the old phone loses it.
    if (!(await staff.locator("details").getAttribute("open").then((v) => v !== null))) await staff.getByText("Fix a mistake or move card").click();
    await staff.getByRole("button", { name: "Move card to a new phone" }).click();
    const sent = staff.waitForResponse((r) => r.request().method() === "POST");
    await confirmDialog(staff, "Yes, it's them");
    const path = /\/s\/[\w-]+\/recover\?code=[\w-]+/.exec(await (await sent).text())![0];
    await expect(staff.getByRole("img", { name: "Card transfer code" })).toBeVisible();
    await other.goto(path);
    await other.getByRole("button", { name: "Move my card" }).click();
    await other.waitForURL(/\/wallet\//);
    // The old phone notices by itself. Loading the page here would collide with its own reload.
    await expect(customer.getByRole("heading", { name: /couldn't find|hindi.*(makita|mahanap)/i })).toBeVisible({ timeout: 20_000 });
    expect(errors).toEqual([]);
  });
}
