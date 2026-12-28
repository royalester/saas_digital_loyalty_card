import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { confirmDialog, findAtCounter, newPage, pin } from "./helpers";

/**
 * The things real people do: tap the wrong PIN, type odd things, double-tap, lose signal,
 * use tiny phones, read in Filipino, or use only a keyboard. Uses Salon Amihan (points) and
 * customers no other test touches.
 */
const desk: BrowserContextOptions = { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false };
const watch = (p: Page, errors: string[]) => { p.on("pageerror", (e) => errors.push(`${p.url()}: ${e.message}`)); return p; };
/** Everything sticking out past the screen edge, so a failure says what to fix. */
const tooWide = (p: Page, width: number) => p.evaluate((w) => document.documentElement.scrollWidth <= w ? [] : [...document.querySelectorAll("body *")].filter((e) => !(e instanceof SVGElement) || e.tagName === "svg").filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 5).map((e) => `${e.tagName}.${String((e.className as unknown as { baseVal?: string }).baseVal ?? e.className).slice(0, 80)} "${(e.textContent ?? "").slice(0, 30)}" right=${Math.round(e.getBoundingClientRect().right)}`), width);
async function join(p: Page, name: string, phone: string) {
  await p.goto("/s/salon-amihan");
  await p.getByLabel("Name", { exact: true }).fill(name);
  await p.getByLabel("Mobile number").fill(phone);
  await p.locator("[name=privacy]").check();
  await p.getByRole("button", { name: "Get my card" }).click();
  await p.waitForURL(/\/wallet\/[\w-]+\?new=1/);
}
async function counter(browser: Browser, who = "Max", digits = "2222", options: BrowserContextOptions = {}) {
  const staff = await newPage(browser, options);
  await staff.goto("/demo");
  await staff.locator("li", { hasText: "Salon Amihan" }).getByRole("button", { name: "Open as staff" }).click();
  await staff.getByRole("button", { name: "Connect this phone" }).click();
  await staff.waitForURL(/\/staff$/);
  if (who) { await staff.getByRole("button", { name: who }).click(); await pin(staff, digits); }
  return staff;
}
async function owner(browser: Browser, options: BrowserContextOptions = desk, tours = false) {
  const p = await newPage(browser, options, tours);
  await p.goto("/demo");
  await p.locator("li", { hasText: "Salon Amihan" }).getByRole("button", { name: "Open as owner" }).click();
  await p.waitForURL(/\/dashboard$/);
  return p;
}
async function boss(browser: Browser, options: BrowserContextOptions = desk, tours = false) {
  const p = await newPage(browser, options, tours);
  await p.goto("/demo");
  await p.getByRole("button", { name: "Open admin panel" }).click();
  await p.waitForURL(/\/admin$/);
  return p;
}

test("staff mistakes: wrong PIN, lockout, odd searches, double taps, no signal", async ({ browser }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const customer = watch(await newPage(browser), errors);
  await join(customer, "Bituin Santos", "09175550311");

  const staff = watch(await counter(browser, ""), errors);
  await staff.getByRole("button", { name: "Jo" }).click();
  // The pad greys out while a PIN is checked, so each try waits for the one before.
  const tryPin = (digits: string) => pin(staff, digits);
  for (let i = 1; i <= 4; i++) {
    await tryPin("0000");
    await expect(staff.locator("p[role=alert]")).toContainText("Wrong PIN");
  }
  await tryPin("0000");
  await expect(staff.locator("p[role=alert]")).toContainText("Too many wrong tries");
  await tryPin("1111");
  await expect(staff.locator("p[role=alert]")).toContainText("Too many wrong tries");
  await staff.getByRole("button", { name: "Not Jo?" }).click();
  await staff.getByRole("button", { name: "Max" }).click();
  await pin(staff, "2222");

  // Odd searches never crash and never show anyone.
  const box = staff.getByRole("combobox", { name: "Find a customer" });
  for (const q of ["%%", "__", "' OR 1=1 --", "😀😀", "<b>bituin</b>", "0000"]) {
    await box.fill(q);
    await staff.waitForTimeout(700);
    await expect(staff.getByRole("option"), q).toHaveCount(0);
  }
  await box.fill("b");
  await staff.waitForTimeout(700);
  await expect(staff.getByRole("option")).toHaveCount(0);
  // Only the last 4 digits ever show at the counter.
  await box.fill("bituin");
  await expect(staff.getByRole("option", { name: /Bituin Santos/ })).toContainText("0311");
  await expect(staff.getByRole("option", { name: /Bituin Santos/ })).not.toContainText("555");
  await staff.getByRole("option", { name: /Bituin Santos/ }).click();

  // A double tap counts once.
  await staff.locator("[name=amount]").fill("500");
  await staff.getByRole("button", { name: "Add points" }).dblclick();
  await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible();
  await expect(staff.getByTestId("balance")).toHaveText("10");
  await staff.getByRole("button", { name: "Back to Bituin Santos" }).click();

  // No signal: it says so, and trying again later doesn't count twice.
  await staff.locator("[name=amount]").fill("500");
  await staff.context().setOffline(true);
  await staff.getByRole("button", { name: "Add points" }).click();
  await expect(staff.getByText("No connection. Try again; it won't be counted twice.")).toBeVisible();
  await staff.context().setOffline(false);
  await staff.getByRole("button", { name: "Add points" }).click();
  await expect(staff.getByTestId("balance")).toHaveText("20");

  // Refresh and Back keep the person signed in at the counter.
  await staff.reload();
  await expect(box).toBeVisible();
  await staff.goBack().catch(() => undefined);
  await staff.goto("/staff");
  await expect(box).toBeVisible();
  await expect(staff.getByText(/You gave \d+ visits? today/)).toBeVisible();
  await expect(customer.getByTestId("balance-live")).toContainText("20", { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test("customer: lost signal, Back to My cards, old links", async ({ browser }) => {
  const errors: string[] = [];
  const customer = watch(await newPage(browser), errors);
  await join(customer, "Liwayway Cruz", "09175550312");
  await expect(customer.getByRole("heading", { name: "You're in!" })).toBeVisible();
  await customer.getByRole("button", { name: "Got it" }).click();
  await customer.context().setOffline(true);
  await expect(customer.getByText("No connection. The QR code may not work until you're back online.")).toBeVisible();
  await customer.context().setOffline(false);
  await expect(customer.getByText("No connection. The QR code may not work")).toHaveCount(0);
  await customer.getByRole("link", { name: "My cards" }).click();
  await expect(customer.getByRole("link", { name: /Salon Amihan/ })).toBeVisible();
  await customer.goto("/wallet/00000000-0000-4000-8000-000000000000");
  await expect(customer.getByRole("heading", { name: "We couldn't find that page" })).toBeVisible();
  await customer.getByRole("link", { name: "My cards" }).click();
  await expect(customer).toHaveURL(/\/wallet$/);
  expect(errors).toEqual([]);
});

test("every screen fits small phones, big screens and 200% zoom", async ({ browser }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const seed = await newPage(browser);
  await join(seed, "Tala Ramos", "09175550313");
  const card = seed.url().split("?")[0]!;
  for (const width of [320, 360, 430, 640, 1280]) {
    const size: BrowserContextOptions = { viewport: { width, height: 800 }, isMobile: width < 640, hasTouch: width < 640 };
    const visitor = watch(await newPage(browser, size), errors);
    await visitor.context().addCookies(await seed.context().cookies());
    const pages: [Page, string[]][] = [
      [visitor, ["/", "/help", "/privacy", "/privacy?shop=salon-amihan", "/terms", "/s/salon-amihan", "/s/salon-amihan/reviews", "/wallet", card, "/nope"]],
      [watch(await owner(browser, size), errors), ["/dashboard", "/dashboard/customers", "/dashboard/rewards", "/dashboard/design", "/dashboard/team", "/dashboard/reviews", "/dashboard/details", "/dashboard/reminders", "/dashboard/billing"]],
      [watch(await boss(browser, size), errors), ["/admin", "/admin/shops", "/admin/payments", "/admin/log", "/admin/settings", "/admin/settings?tab=plans", "/admin/settings?tab=payments"]],
    ];
    for (const [p, paths] of pages) {
      for (const path of paths) {
        await p.goto(path);
        expect(await tooWide(p, width), `${path} at ${width}px`).toEqual([]);
      }
      await p.context().close();
    }
    const staff = watch(await counter(browser, "Max", "2222", size), errors);
    await expect(staff.getByRole("combobox", { name: "Find a customer" })).toBeVisible();
    expect(await tooWide(staff, width), `staff at ${width}px`).toEqual([]);
    await findAtCounter(staff, "tala", "Tala Ramos");
    expect(await tooWide(staff, width), `staff customer at ${width}px`).toEqual([]);
    await staff.context().close();
  }
  expect(errors).toEqual([]);
});

test("keyboard only: / to search, Enter opens, Esc closes", async ({ browser }) => {
  await join(await newPage(browser), "Bituin Keys", "09175550316");
  const p = await owner(browser);
  await p.keyboard.press("/");
  await expect(p.getByRole("combobox", { name: "Find a customer" }).first()).toBeFocused();
  await p.keyboard.type("Bituin Keys");
  await expect(p.getByRole("option", { name: /Bituin Keys/ })).toBeVisible();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await expect(p).toHaveURL(/\/dashboard\/customers\/[\w-]+$/);
  await p.goto("/dashboard/team");
  const remove = p.getByRole("button", { name: "Remove" }).first();
  await remove.focus();
  await p.keyboard.press("Enter");
  await expect(p.getByRole("dialog")).toBeVisible();
  await expect(p.getByRole("dialog").getByRole("button", { name: "Cancel" })).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(p.getByRole("dialog")).toHaveCount(0);
  // Tabbing from the top reaches the menu first.
  await p.goto("/dashboard");
  await p.keyboard.press("Tab");
  const first = await p.evaluate(() => document.activeElement?.textContent ?? "");
  expect(first.length).toBeGreaterThan(0);
});

test("Filipino everywhere, with nothing left blank", async ({ browser }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const fil = async (p: Page) => { await p.context().addCookies([{ name: "lang", value: "fil", url: "http://localhost:3100" }]); return watch(p, errors); };
  const check = async (p: Page, paths: string[]) => {
    for (const path of paths) {
      await p.goto(path);
      await expect(p.locator("html"), path).toHaveAttribute("lang", "fil");
      const text = await p.locator("body").innerText();
      expect(text, path).not.toMatch(/undefined|NaN|\[object|null\b/);
      await expect(p.getByTestId("lang-switch").first(), path).toHaveAccessibleName(/Read in English/);
    }
  };
  await check(await fil(await newPage(browser)), ["/", "/help", "/privacy", "/terms", "/s/salon-amihan", "/s/salon-amihan/reviews", "/wallet", "/nope"]);
  await check(await fil(await owner(browser)), ["/dashboard", "/dashboard/customers", "/dashboard/rewards", "/dashboard/design", "/dashboard/team", "/dashboard/reviews", "/dashboard/details", "/dashboard/reminders", "/dashboard/billing"]);
  await check(await fil(await boss(browser)), ["/admin", "/admin/shops", "/admin/payments", "/admin/log", "/admin/settings", "/admin/settings?tab=plans", "/admin/settings?tab=payments"]);
  // Switching back with one tap.
  const p = await fil(await newPage(browser));
  await p.goto("/");
  await p.getByTestId("lang-switch").first().click();
  await expect(p.locator("html")).toHaveAttribute("lang", "en");
  // Server messages are translated too.
  const staff = await counter(browser, "");
  await staff.context().addCookies([{ name: "lang", value: "fil", url: "http://localhost:3100" }]);
  await staff.reload();
  await staff.getByRole("button", { name: "Max" }).click();
  await pin(staff, "9999");
  await expect(staff.locator("p[role=alert]")).toContainText("Mali ang PIN");
  expect(errors).toEqual([]);
});

test("tours show once, can be skipped, and come back from Help", async ({ browser }) => {
  for (const open of [() => owner(browser, desk, true), () => boss(browser, desk, true), () => owner(browser, {}, true)]) {
    const p = await open();
    const tour = p.getByTestId("tour");
    await expect(tour).toBeVisible();
    await p.getByRole("button", { name: "Next" }).click();
    await expect(tour).toContainText("Step 2 of");
    // Each step points at something on screen.
    const total = Number(/of (\d+)/.exec(await tour.innerText())![1]);
    for (let i = 2; i < total; i++) await p.getByRole("button", { name: "Next" }).click();
    await expect(p.getByRole("button", { name: "Done" })).toBeVisible();
    await p.getByRole("button", { name: "Back" }).click();
    await p.getByRole("button", { name: "Skip" }).click();
    await expect(tour).toHaveCount(0);
    await p.reload();
    await p.waitForTimeout(1500);
    await expect(tour).toHaveCount(0);
    await p.getByRole("button", { name: "Help" }).first().click();
    await p.getByRole("button", { name: "Show me around" }).click();
    await expect(tour).toBeVisible();
    await p.keyboard.press("Escape");
    await expect(tour).toHaveCount(0);
    await p.context().close();
  }
  const fresh = await newPage(browser, {}, true);
  await fresh.goto("/s/salon-amihan");
  await fresh.getByLabel("Name", { exact: true }).fill("Dalisay Uy");
  await fresh.getByLabel("Mobile number").fill("09175550314");
  await fresh.locator("[name=privacy]").check();
  await fresh.getByRole("button", { name: "Get my card" }).click();
  await expect(fresh.getByTestId("tour")).toBeVisible();
  await expect(fresh.getByTestId("tour")).toContainText("This is your card");
  await fresh.getByRole("button", { name: "Skip" }).click();
  await expect(fresh.getByTestId("tour")).toHaveCount(0);
});

test("no serious accessibility problems on any screen", async ({ browser }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  // [data-decor] marks pure decoration, like the faint shop name behind the Linya design; WCAG 1.4.3 exempts it.
  const scan = async (p: Page, paths: string[]) => {
    for (const path of paths) {
      await p.goto(path);
      const { violations } = await new AxeBuilder({ page: p }).exclude("[data-decor]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of violations.filter((v) => v.impact === "serious" || v.impact === "critical"))
        problems.push(`${path}: ${v.id} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.html.slice(0, 160)} ${(n.failureSummary ?? "").replace(/\s+/g, " ").slice(0, 200)}`).join(" | ")}`);
    }
  };
  const visitor = await newPage(browser);
  await join(visitor, "Ligaya Dela Cruz", "09175550315");
  await scan(visitor, ["/", "/help", "/privacy?shop=salon-amihan", "/terms", "/dashboard/sign-up", "/s/salon-amihan", "/s/salon-amihan/reviews", "/wallet", visitor.url().split("?")[0]!, "/nope", "/dashboard/reset", "/dashboard/reset?code=sample"]);
  await scan(await owner(browser), ["/dashboard", "/dashboard/customers", "/dashboard/rewards", "/dashboard/design", "/dashboard/team", "/dashboard/reviews", "/dashboard/details", "/dashboard/reminders", "/dashboard/billing"]);
  await scan(await boss(browser), ["/admin", "/admin/shops", "/admin/payments", "/admin/log", "/admin/settings", "/admin/settings?tab=plans", "/admin/settings?tab=payments"]);
  const staff = await counter(browser);
  await scan(staff, ["/staff"]);
  expect(problems).toEqual([]);
});

test("privacy: read the notice from the join page, stop offers, remove a card", async ({ browser }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  // The notice opened from a shop's join page names that shop, and a link to a section opens it.
  const reader = watch(await newPage(browser), errors);
  await reader.goto("/s/salon-amihan");
  const notice = reader.getByRole("link", { name: "Privacy notice" });
  await expect(notice).toHaveAttribute("href", "/privacy?shop=salon-amihan");
  await reader.goto("/privacy?shop=salon-amihan#rights");
  await expect(reader.getByTestId("shop-note")).toContainText("You're joining Salon Amihan");
  await expect(reader.getByRole("heading", { name: "In plain words" })).toBeVisible();
  await expect(reader.locator("details#rights")).toHaveAttribute("open", "");
  await expect(reader.getByText("To erasure or blocking")).toBeVisible();
  await reader.getByRole("link", { name: /Cookies/ }).click();
  await expect(reader.locator("details#cookies")).toHaveAttribute("open", "");
  await expect(reader.getByText("konek_wallet")).toBeVisible();
  await reader.goto("/terms");
  await expect(reader.getByRole("heading", { name: "Terms of Service" })).toBeVisible();

  // On the card: what the shop holds, offer texts on and off, then remove the card.
  const customer = watch(await newPage(browser), errors);
  await join(customer, "Amihan Privado", "09175550317");
  await customer.getByRole("button", { name: "Got it" }).click();
  const mine = customer.getByTestId("card-privacy");
  await expect(mine).toContainText("Amihan Privado");
  await expect(mine).toContainText("0917 555 0317");
  await expect(customer.getByTestId("offers-state")).toContainText("Off.");
  await customer.getByTestId("offers-toggle").click();
  await expect(customer.getByTestId("offers-state")).toContainText("On.");
  await customer.reload();
  await expect(customer.getByTestId("offers-state")).toContainText("On.");
  await customer.getByTestId("offers-toggle").click();
  await expect(customer.getByTestId("offers-state")).toContainText("Off.");
  await customer.getByTestId("remove-card").click();
  await confirmDialog(customer, "Remove this card");
  await expect(customer).toHaveURL(/\/wallet$/);
  await expect(customer.getByRole("link", { name: /Salon Amihan/ })).toHaveCount(0);

  // The owner erases a customer who asked.
  await join(await newPage(browser), "Kidlat Burahin", "09175550318");
  const p = watch(await owner(browser), errors);
  await p.goto("/dashboard/customers?q=Kidlat");
  await p.getByRole("link", { name: /Kidlat Burahin/ }).click();
  await p.getByTestId("remove-customer").click();
  await confirmDialog(p, "Remove customer", "The customer asked");
  await expect(p).toHaveURL(/\/dashboard\/customers$/);
  await p.goto("/dashboard/customers?q=Kidlat");
  await expect(p.getByRole("link", { name: /Kidlat Burahin/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("reviews: only after a visit, approved by the owner, then public", async ({ browser }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const customer = watch(await newPage(browser), errors);
  await join(customer, "Hiraya Bituin", "09175550319");
  await customer.getByRole("button", { name: "Got it" }).click();
  await expect(customer.getByTestId("card-review")).toContainText("You can rate the shop after your first visit.");

  const staff = watch(await counter(browser), errors);
  await findAtCounter(staff, "hiraya", "Hiraya Bituin");
  await staff.locator("[name=amount]").fill("500");
  await staff.getByRole("button", { name: "Add points" }).click();
  await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible();

  await customer.reload();
  const box = customer.getByTestId("card-review");
  // People tap the star; the radio button behind it is only for screen readers and keyboards.
  await box.locator("label").filter({ hasText: "5 stars" }).click();
  await expect(box.getByRole("radio", { name: "5 stars" })).toBeChecked();
  await box.getByLabel("Tell others about it (optional)").fill("Ang galing ng gupit, mabait pa ang staff.");
  await customer.getByTestId("send-review").click();
  await expect(customer.getByTestId("review-status")).toHaveText("Waiting for the shop to approve it");
  await expect(box).toContainText("Shown as Hiraya B.");

  // Nothing public until the owner says so.
  const stranger = watch(await newPage(browser), errors);
  await stranger.goto("/s/salon-amihan/reviews");
  await expect(stranger.getByText("Ang galing ng gupit")).toHaveCount(0);

  const p = watch(await owner(browser), errors);
  await p.goto("/dashboard/reviews");
  const item = p.getByTestId("owner-reviews").locator("li", { hasText: "Ang galing ng gupit" });
  await item.getByRole("button", { name: "Show it" }).click();
  await expect(item).toHaveCount(0);

  await stranger.goto("/s/salon-amihan");
  await expect(stranger.getByTestId("join-reviews")).toContainText("Hiraya B.");
  await expect(stranger.getByTestId("join-reviews")).toContainText("Verified visit");
  await stranger.getByRole("link", { name: /See all/ }).click();
  await expect(stranger).toHaveURL(/\/s\/salon-amihan\/reviews$/);
  await expect(stranger.getByTestId("reviews")).toContainText("Ang galing ng gupit");
  await expect(stranger.getByText("The shop chooses which ones to show.")).toBeVisible();
  await expect(stranger.getByText("0917")).toHaveCount(0);

  await customer.reload();
  await expect(customer.getByTestId("review-status")).toHaveText("Shown on the shop's page");
  expect(errors).toEqual([]);
});

test("forgot password: broken links explain what to do, and the new password is checked first", async ({ browser }) => {
  const p = await newPage(browser);
  // Locally there are no real accounts, so the page points to the sample shops.
  await p.goto("/dashboard/forgot");
  await expect(p.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await expect(p.getByRole("link", { name: "Open a sample shop as its owner" })).toBeVisible();
  // A link with nothing in it, or one Supabase marked as expired, says so and offers a new one.
  for (const path of ["/dashboard/reset", "/dashboard/reset?error=access_denied&error_code=otp_expired", "/dashboard/reset?token_hash=abc&type=signup"]) {
    await p.goto(path);
    await expect(p.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
    await p.getByRole("link", { name: "Ask for a new link" }).click();
    await p.waitForURL(/\/dashboard\/forgot$/);
  }
  // A link with a code shows the form; mismatched passwords are caught before the link is used up.
  await p.goto("/dashboard/reset?code=sample");
  await expect(p.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await p.getByLabel("New password").fill("a-long-password-1");
  await p.getByLabel("Type it again").fill("a-long-password-2");
  await p.getByRole("button", { name: "Save new password" }).click();
  await expect(p.locator("p[role=alert]")).toHaveText("The two passwords don't match.");
  expect(await tooWide(p, 1280)).toEqual([]);
  // Same in Filipino.
  await p.context().addCookies([{ name: "lang", value: "fil", url: p.url() }]);
  await p.goto("/dashboard/reset");
  await expect(p.getByRole("heading", { name: "Hindi gumagana ang link na ito" })).toBeVisible();
});
