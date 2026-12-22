import { expect, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";

/**
 * A fresh browser that has already seen every tour, so tours don't cover what the test taps.
 * Each one gets its own address, like separate phones, so the limits on connecting phones apply per phone.
 */
export async function newPage(browser: Browser, options: BrowserContextOptions = {}, tours = false) {
  const ip = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250) + 1).join(".")}`;
  const context = await browser.newContext({ ...options, extraHTTPHeaders: { "x-forwarded-for": ip, ...options.extraHTTPHeaders } });
  if (!tours) await context.addInitScript(() => { try { for (const r of ["customer", "staff", "owner", "admin"]) localStorage.setItem(`konek-tour-${r}`, "done"); } catch { /* blank pages have no storage */ } });
  return context.newPage();
}

export const pin = async (p: Page, digits: string) => { for (const d of digits) await p.getByRole("button", { name: d, exact: true }).click(); };

/** At the counter: type in the search box and open the customer. */
export async function findAtCounter(staff: Page, query: string, name: string) {
  await staff.getByRole("combobox", { name: "Find a customer" }).fill(query);
  await staff.getByRole("option", { name: new RegExp(name) }).click();
  await expect(staff.getByRole("heading", { name })).toBeVisible();
}

/** Answers an in-page "are you sure?" box, picking a reason first when it asks for one. */
export async function confirmDialog(p: Page, confirm: string | RegExp, reason?: string) {
  const box = p.getByRole("dialog");
  if (reason) await box.getByRole("radio", { name: reason }).check();
  await box.getByRole("button", { name: confirm }).click();
  await expect(box).toHaveCount(0);
}
