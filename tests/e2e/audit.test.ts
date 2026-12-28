import { writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { confirmDialog, findAtCounter, newPage, pin } from "./helpers";

/**
 * Every feature owners, staff and customers have, used for real on each plan at one shop: Salon Amihan (points).
 * It keeps going after a failure and lists them all at the end, with the full table in test-results/audit.json.
 * Runs after the tests that use the sample shops, and before the ones that change prices.
 */
type Result = { plan: string; who: string; feature: string; state: string };
const SETUP = {
  free: { price: "Free", has: ["along", "reminders", "details"], staff: 2 },
  starter: { price: "₱399 / month", has: ["designs", "along", "reminders", "details"], staff: 5 },
  pro: { price: "₱799 / month", has: ["designs", "reviews", "levels", "export", "along", "reminders", "details"], staff: null },
};
const ALL = ["designs", "reviews", "levels", "export", "along", "reminders", "details"];

test("every feature on every plan, and nothing switched off in Settings", async ({ browser }) => {
  test.setTimeout(420_000);
  const results: Result[] = [], broken: string[] = [], errors: string[] = [];
  const open = async (width = 1280) => {
    const p = await newPage(browser, width > 500 ? { viewport: { width, height: 900 }, isMobile: false, hasTouch: false } : {});
    p.setDefaultTimeout(10_000);
    p.on("pageerror", (e) => errors.push(`${p.url()}: ${e.message}`));
    p.on("response", (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
    return p;
  };
  const saved = (p: Page, text: string | RegExp) => expect(p.getByText(text).first()).toBeVisible();
  let plan = "";
  const check = async (who: string, feature: string, run: () => Promise<unknown>, state = "works") => {
    try { await run(); results.push({ plan, who, feature, state }); }
    catch (e) {
      const why = String(e instanceof Error ? e.message : e).replace(/\u001b\[\d+m/g, "").split("\n").filter(Boolean).slice(0, 7).join(" | ");
      results.push({ plan, who, feature, state: "BROKEN" });
      const seen = who === "staff" ? ` || on screen: ${(await staff.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 300)}` : "";
      broken.push(`${plan} · ${who} · ${feature}: ${why}${seen}`);
    }
  };

  const boss = await open(), owner = await open(), staff = await open(412);
  await boss.goto("/demo");
  await boss.getByRole("button", { name: "Open admin panel" }).click();
  await boss.waitForURL(/\/admin$/);
  await owner.goto("/demo");
  await owner.locator("li", { hasText: "Salon Amihan" }).getByRole("button", { name: "Open as owner" }).click();
  await owner.waitForURL(/\/dashboard$/);

  // What a fresh setup ships with, as the super admin sees it.
  plan = "as shipped";
  await check("admin", "every feature is on", async () => {
    await boss.goto("/admin/settings");
    for (const f of ALL) await expect(boss.getByTestId(`feature-${f}`).getByText("On", { exact: true })).toBeVisible({ timeout: 5000 });
    await expect(boss.getByText("Off everywhere", { exact: true })).toHaveCount(0);
  });
  for (const [id, want] of Object.entries(SETUP)) await check("admin", `${id} plan: price and features as agreed`, async () => {
    await boss.goto("/admin/settings?tab=plans");
    const card = boss.getByTestId(`plan-${id}`);
    await expect(card).toContainText(want.price);
    await card.getByText("Edit", { exact: true }).click();
    const names = { designs: /All card designs/, reviews: /Customer reviews/, levels: /Customer levels/, export: /Customer list download/, along: /Rewards along the way/, reminders: /Customer reminders/, details: /Shop details/ };
    for (const f of ALL) expect(await card.getByRole("checkbox", { name: names[f as keyof typeof names] }).isChecked(), f).toBe(want.has.includes(f));
  });
  const shops: Record<string, string> = {};
  await check("admin", "no shop has a feature taken away", async () => {
    for (const name of ["Kape Kanto", "Labada Express", "Salon Amihan"]) {
      await boss.goto(`/admin/shops?q=${encodeURIComponent(name)}`);
      await boss.getByRole("link", { name: new RegExp(name) }).click();
      await boss.waitForURL(/\/admin\/shops\/[\w-]+$/);
      shops[name] = boss.url();
      await boss.goto(`${shops[name]}?tab=features`);
      for (const f of ALL) await expect(boss.getByTestId(`shop-feature-${f}`), `${name} ${f}`).toContainText("On, in their plan");
    }
  });
  const salon = shops["Salon Amihan"]!;

  // Owners can pay only once the admin says where to send money.
  await check("admin", "save payment details", async () => {
    await boss.goto("/admin/settings?tab=payments");
    await boss.locator("[name=gcashName]").fill("Konek Plus Test");
    await boss.locator("[name=gcashNumber]").fill("0917 000 1234");
    await boss.getByRole("button", { name: "Save payment details" }).click();
    await saved(boss, /^Saved\. Owners see/);
  });

  // One counter phone stays connected through every plan.
  await staff.goto("/demo");
  await staff.locator("li", { hasText: "Salon Amihan" }).getByRole("button", { name: "Open as staff" }).click();
  await staff.getByRole("button", { name: "Connect this phone" }).click();
  await staff.waitForURL(/\/staff$/);
  const signIn = async (name: "Jo" | "Max") => {
    const change = staff.getByRole("button", { name: "Switch person" });
    await staff.goto("/staff");
    await expect(change.or(staff.getByText("Who's at the counter?"))).toBeVisible();
    if (await change.isVisible()) await change.click();
    // Not just "Jo": that also matches "Show join QR" while the counter screen closes.
    await staff.getByRole("button", { name: new RegExp(`^${name}\\b`) }).click();
    await pin(staff, { Jo: "1111", Max: "2222" }[name]);
    await expect(change).toBeVisible();
  };
  const photo = await sharp({ create: { width: 1200, height: 600, channels: 3, background: "#b0643a" } }).jpeg().toBuffer();
  const logo = await sharp({ create: { width: 400, height: 400, channels: 3, background: "#0b6e4f" } }).png().toBuffer();

  const walk = async (label: string, id: keyof typeof SETUP, round: number) => {
    const has = (f: string) => SETUP[id].has.includes(f);
    plan = label;
    await check("admin", "change this shop's plan", async () => {
      if (label === "Free trial") { await owner.goto("/dashboard/billing"); await expect(owner.getByText(/free trial until/)).toBeVisible(); return; }
      await boss.goto(`${salon}?tab=plan`);
      await boss.getByRole("combobox", { name: "Plan" }).selectOption(id);
      await boss.getByLabel(/^Last day/).fill(id === "free" ? "" : new Date(Date.now() + 25 * 86_400_000).toISOString().slice(0, 10));
      await boss.getByRole("checkbox").uncheck();
      await boss.getByLabel(/^Reason/).fill(`Audit ${label}`);
      await boss.getByRole("button", { name: "Save plan" }).click();
      await saved(boss, "Plan updated.");
    });

    // ---- Owner: set up the shop
    await check("owner", "every menu page opens", async () => {
      for (const path of ["", "/customers", "/rewards", "/design", "/team", "/reviews", "/details", "/reminders", "/billing"]) {
        expect((await owner.goto("/dashboard" + path))!.status(), path).toBe(200);
        await expect(owner.getByRole("heading", { level: 1 }).first(), path).toBeVisible();
      }
      await owner.goto("/help");
      await expect(owner.getByRole("heading").first()).toBeVisible();
    });
    await check("owner", "home: numbers, shortcuts, latest activity", async () => {
      await owner.goto("/dashboard");
      await expect(owner.getByRole("heading", { name: "Latest activity" })).toBeVisible();
      expect(await owner.locator("[data-tour=quick] li").count()).toBe(4);
    });
    await check("owner", "change how customers earn", async () => {
      await owner.goto("/dashboard/rewards");
      await owner.getByRole("button", { name: "Save", exact: true }).click();
      await saved(owner, "Saved. New visits use these settings.");
    });
    await check("owner", "add and remove a reward", async () => {
      const add = owner.locator("form", { has: owner.getByRole("button", { name: "Add reward" }) });
      await add.getByLabel("Reward", { exact: true }).fill(`Prize ${round}`);
      await add.getByLabel("Cost in points").fill("15000");
      await owner.getByRole("button", { name: "Add reward" }).click();
      const row = owner.locator("li", { hasText: `Prize ${round}` });
      await expect(row).toBeVisible();
      await row.getByRole("button", { name: "Remove" }).click();
      await confirmDialog(owner, "Remove");
      await expect(row).toHaveCount(0);
    });
    if (has("levels")) await check("owner", "customer levels", async () => {
      await owner.goto("/dashboard/rewards");
      if (round === 1) {
        await owner.getByLabel("Level name").fill("Suki");
        await owner.getByLabel(/^Visits needed/).fill("1");
        await owner.getByLabel(/^Earns how many times more/).fill("2");
        await owner.getByRole("button", { name: "Add level" }).click();
      }
      await expect(owner.getByRole("button", { name: "Add level" })).toBeVisible();
      await expect(owner.locator("li", { hasText: "Suki" })).toBeVisible();
    });
    else await check("owner", "customer levels", async () => {
      await owner.goto("/dashboard/rewards");
      await expect(owner.getByTestId("locked-levels")).toContainText("Included in Pro, ₱799 / month");
      await expect(owner.locator("li", { hasText: "Suki" })).toBeVisible();
    }, "locked, saved");

    await check("owner", "shop name, colour and logo", async () => {
      await owner.goto("/dashboard/design");
      await owner.getByLabel("Logo: choose a picture").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
      await expect(owner.getByRole("img", { name: "Current logo" })).toBeVisible();
      await owner.locator("input[type=color]").fill(["#0b6e4f", "#8a1f5c", "#1f4e8a", "#7a3b00"][round - 1]!);
      await owner.getByRole("button", { name: "Save design" }).click();
      await saved(owner, /^Saved\. Customers/);
    });
    if (has("designs")) await check("owner", "all card designs and shop photo", async () => {
      await owner.goto("/dashboard/design");
      expect(await owner.locator("[name=themeId]").count()).toBe(3);
      if (round === 1) {
        await owner.getByLabel("Shop photo: choose a picture").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: photo });
        await expect(owner.getByRole("img", { name: "Current photo" })).toBeVisible();
        await owner.getByText("Karatula", { exact: true }).click();
        await owner.getByRole("button", { name: "Save design" }).click();
        await saved(owner, /^Saved\. Customers/);
        await owner.reload();
      }
      // The choice made on the first plan is still there on every later one that includes it.
      await expect(owner.locator("[name=themeId][value=karatula]")).toBeChecked();
      await expect(owner.getByRole("img", { name: "Current photo" })).toBeVisible();
    });
    else await check("owner", "all card designs and shop photo", async () => {
      await owner.goto("/dashboard/design");
      expect(await owner.locator("[name=themeId]").count()).toBe(1);
      await expect(owner.getByTestId("locked-designs")).toContainText("What you already set up is saved");
    }, "locked, saved");
    await check("owner", "print the QR poster", async () => {
      expect((await owner.goto("/poster/salon-amihan"))!.status()).toBe(200);
      await expect(owner.locator(".qr")).toBeVisible();
    });

    // ---- Owner: team and counter phones
    const seats = SETUP[id].staff;
    await check("owner", "add staff, change a PIN, remove staff", async () => {
      await owner.goto("/dashboard/team");
      if (seats === 2) {
        await expect(owner.getByText("2 of 2 staff used.")).toBeVisible();
        await expect(owner.getByRole("button", { name: "Add person" })).toHaveCount(0);
      } else {
        await owner.getByLabel("Name", { exact: true }).fill(`Tess ${round}`);
        await owner.getByLabel("4-digit PIN").fill("4321");
        await owner.getByRole("button", { name: "Add person" }).click();
        const row = owner.locator("li", { hasText: `Tess ${round}` });
        await expect(row).toBeVisible();
        await row.getByRole("button", { name: "Remove" }).click();
        await confirmDialog(owner, "Remove");
        await expect(row).toHaveCount(0);
      }
      await owner.locator("li", { hasText: "Jo" }).getByRole("button", { name: "New PIN" }).click();
      await owner.getByLabel("New 4-digit PIN").fill("1111");
      await owner.getByRole("button", { name: "Save PIN" }).click();
      await saved(owner, "PIN changed.");
    }, seats === 2 ? "works, 2 staff at most" : "works");
    await check("owner", "connect and disconnect a counter phone", async () => {
      await owner.goto("/dashboard/team");
      await owner.getByLabel("Phone name").fill(`Spare ${round}`);
      await owner.getByRole("button", { name: "Connect a phone" }).click();
      const link = await owner.getByRole("link", { name: "Connect it here" }).getAttribute("href");
      const spare = await open(412);
      await spare.goto(link!);
      await spare.getByRole("button", { name: "Connect this phone" }).click();
      await expect(spare.getByText("Who's at the counter?")).toBeVisible();
      await owner.goto("/dashboard/team");
      await owner.locator("li", { hasText: `Spare ${round}` }).getByRole("button", { name: "Disconnect" }).click();
      await confirmDialog(owner, "Disconnect");
      await expect(owner.locator("li", { hasText: `Spare ${round}` })).toHaveCount(0);
      await spare.reload();
      await expect(spare.getByText("Connect this phone first")).toBeVisible();
      await spare.context().close();
    });

    // ---- Customer joins, staff serve them
    const who = `Audit ${["Una", "Dalawa", "Tatlo", "Apat"][round - 1]}`, number = `0917555040${round}`;
    const customer = await open(412);
    await check("customer", "join from the QR and get a card", async () => {
      await customer.goto("/s/salon-amihan");
      await customer.getByLabel("Name", { exact: true }).or(customer.getByLabel("Pangalan", { exact: true })).fill(who);
      await customer.getByLabel("Mobile number").fill(number);
      await customer.locator("[name=privacy]").check();
      await customer.locator("form button[type=submit], form button:not([type])").last().click();
      await customer.waitForURL(/\/wallet\/[\w-]+/);
      await customer.getByRole("button", { name: "Got it" }).click();
      await expect(customer.locator(".qr").first()).toBeVisible();
    });
    await check("customer", "card shows the right design", () => expect(customer.locator("main.theme")).toHaveClass(has("designs") ? /\bkaratula\b/ : /\blinya\b/));
    await check("staff", "sign in, find a customer, give points", async () => {
      await signIn("Jo");
      await findAtCounter(staff, number.slice(-4), who);
      await staff.locator("[name=amount]").fill("500");
      await staff.getByRole("button", { name: "Add points" }).click();
      await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible();
      await expect(staff.getByTestId("balance")).toHaveText("10");
    });
    await check("customer", "open card updates by itself", () => expect(customer.getByTestId("balance-live")).toContainText("10", { timeout: 20_000 }));
    // The second visit earns double at the Suki level, but only when the plan includes levels.
    const second = has("levels") ? 20 : 10;
    await check("customer", "level bonus on points", async () => {
      await staff.getByRole("button", { name: `Back to ${who}` }).click();
      await staff.locator("[name=amount]").fill("500");
      await staff.getByRole("button", { name: "Add points" }).click();
      await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible();
      await expect(staff.getByTestId("balance")).toHaveText(String(10 + second));
    }, has("levels") ? "works" : "locked, normal points given");
    await check("staff", "staff can't undo, managers can", async () => {
      await staff.getByRole("button", { name: `Back to ${who}` }).click();
      await staff.getByText("Fix a mistake or move card").click();
      await expect(staff.getByText("Only managers can undo entries.")).toBeVisible();
      await expect(staff.getByRole("button", { name: "Undo" })).toHaveCount(0);
      await signIn("Max");
      await findAtCounter(staff, number.slice(-4), who);
      await staff.getByText("Fix a mistake or move card").click();
      await staff.getByRole("button", { name: "Undo" }).first().click();
      await confirmDialog(staff, "Undo", "Wrong amount");
      await expect(staff.getByTestId("balance")).toHaveText("10");
    });
    await check("staff", "manager approves a large amount", async () => {
      await signIn("Jo");
      await findAtCounter(staff, number.slice(-4), who);
      await staff.locator("[name=amount]").fill("25000");
      await staff.getByRole("button", { name: "Add points" }).click();
      await staff.getByRole("button", { name: /Approve as Max/ }).click();
      await pin(staff, "2222");
      await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible();
      await expect(staff.getByTestId("balance")).toHaveText(String(10 + 50 * second));
    });
    await check("staff", "customer claims a reward", async () => {
      await staff.getByRole("button", { name: `Back to ${who}` }).click();
      await expect(customer.getByRole("button", { name: /₱100 off/ }).first()).toBeVisible({ timeout: 20_000 });
      await staff.getByRole("button", { name: "Give ₱100 off" }).click();
      await confirmDialog(staff, "Give ₱100 off");
      await expect(staff.getByTestId("balance")).toHaveText(String(10 + 50 * second - 200));
    });
    await check("staff", "show the join QR at the counter", async () => {
      await staff.goto("/staff");
      await staff.getByRole("button", { name: "Show join QR" }).click();
      await expect(staff.getByRole("dialog").getByRole("img")).toBeVisible();
      await staff.getByRole("dialog").getByRole("button", { name: "Close" }).last().click();
    });

    // ---- Customer's own choices
    if (has("reviews")) await check("customer", "write a review, owner approves it, public sees it", async () => {
      await customer.reload();
      const box = customer.getByTestId("card-review");
      await box.locator("label").filter({ hasText: "5 stars" }).click();
      await box.getByLabel("Tell others about it (optional)").fill(`Audit review ${round}`);
      await customer.getByTestId("send-review").click();
      await expect(customer.getByTestId("review-status")).toHaveText("Waiting for the shop to approve it");
      await owner.goto("/dashboard/reviews");
      const item = owner.getByTestId("owner-reviews").locator("li", { hasText: `Audit review ${round}` });
      await item.getByRole("button", { name: "Show it" }).click();
      await expect(item).toHaveCount(0);
      const stranger = await open(412);
      await stranger.goto("/s/salon-amihan/reviews");
      await expect(stranger.getByText(`Audit review ${round}`)).toBeVisible();
      if (round > 1) await expect(stranger.getByText("Audit review 1")).toBeVisible();
      await stranger.context().close();
    });
    else await check("customer", "write a review, owner approves it, public sees it", async () => {
      await customer.reload();
      await expect(customer.getByTestId("card-privacy")).toBeVisible();
      await expect(customer.getByTestId("card-review")).toHaveCount(0);
      const stranger = await open(412);
      await stranger.goto("/s/salon-amihan/reviews");
      await expect(stranger).toHaveURL(/\/s\/salon-amihan$/);
      await expect(stranger.getByTestId("join-reviews")).toHaveCount(0);
      await stranger.context().close();
      await owner.goto("/dashboard/reviews");
      await expect(owner.getByTestId("locked-reviews")).toContainText("What you already set up is saved");
    }, "locked, saved");
    await check("customer", "offer texts on and off", async () => {
      await customer.getByTestId("offers-toggle").click();
      await expect(customer.getByTestId("offers-state")).toContainText("On.");
    });
    await check("customer", "My cards and Filipino", async () => {
      const card = customer.url();
      await customer.goto("/wallet");
      await expect(customer.getByRole("link", { name: /Salon Amihan/ })).toBeVisible();
      const words = await customer.locator("h1").first().innerText();
      await customer.getByTestId("lang-switch").first().click();
      await expect(customer.locator("h1").first()).not.toHaveText(words);
      await customer.getByTestId("lang-switch").first().click();
      await expect(customer.locator("h1").first()).toHaveText(words);
      await customer.goto(card);
    });

    // ---- Owner looks after customers
    await check("owner", "search, filter and sort customers", async () => {
      for (const q of ["ready=1", "inactive=30", "inactive=60", "inactive=90", "sort=visits", "sort=last"]) {
        expect((await owner.goto(`/dashboard/customers?${q}`))!.status(), q).toBe(200);
      }
      await owner.goto(`/dashboard/customers?q=${encodeURIComponent(who)}`);
      await expect(owner.getByRole("link", { name: new RegExp(who) })).toBeVisible();
    });
    await check("owner", "customer page: Text button and offers", async () => {
      await owner.getByRole("link", { name: new RegExp(who) }).click();
      await owner.waitForURL(/\/customers\/[\w-]{36}/);
      await expect(owner.getByRole("link", { name: "Send a text" })).toHaveAttribute("href", /^sms:\+63917555040\d\?body=/);
      await owner.getByTestId("customer-offers").click();
      await confirmDialog(owner, "Turn off offer texts");
      await expect(owner.getByRole("link", { name: "Send a text" })).toHaveCount(0);
    });
    await check("owner", "undo an entry", async () => {
      const undos = owner.getByRole("button", { name: "Undo", exact: true }), before = await undos.count();
      expect(before).toBeGreaterThan(0);
      await undos.first().click();
      await confirmDialog(owner, "Undo", "Wrong amount");
      await expect(undos).toHaveCount(before - 1);
    });
    await check("owner", "download the customer list", async () => {
      const file = await owner.request.get("/dashboard/customers/export");
      expect(file.status()).toBe(has("export") ? 200 : 403);
      if (has("export")) expect(await file.text()).toContain(who);
      await owner.goto("/dashboard/customers");
      await expect(has("export") ? owner.getByRole("link", { name: "Download CSV" }) : owner.getByTestId("locked-export")).toBeVisible();
    }, has("export") ? "works" : "locked");
    await check("owner", "Plan page shows plans and prices", async () => {
      await owner.goto("/dashboard/billing");
      await expect(owner.getByText("₱399").first()).toBeVisible();
      await expect(owner.getByText("₱799").first()).toBeVisible();
      await expect(owner.getByRole("button", { name: "Send for checking" })).toBeVisible();
    });

    // ---- Moving and leaving
    await check("staff", "move a card to a new phone", async () => {
      await signIn("Max");
      await findAtCounter(staff, number.slice(-4), who);
      await staff.getByText("Fix a mistake or move card").click();
      await staff.getByRole("button", { name: "Move card to a new phone" }).click();
      const sent = staff.waitForResponse((r) => r.request().method() === "POST");
      await confirmDialog(staff, "Yes, it's them");
      const path = /\/s\/[\w-]+\/recover\?code=[\w-]+/.exec(await (await sent).text())![0];
      const next = await open(412);
      await next.goto(path);
      await next.getByRole("button", { name: "Move my card" }).click();
      await next.waitForURL(/\/wallet\//);
      // The first customer stays, so their review can be seen coming back on the last plan.
      if (round === 1) return next.context().close();
      await next.getByTestId("remove-card").click();
      await confirmDialog(next, "Remove this card");
      await expect(next).toHaveURL(/\/wallet$/);
      await next.context().close();
    });
    if (round > 1) await check("customer", "remove a card and be erased", async () => {
      await owner.goto(`/dashboard/customers?q=${encodeURIComponent(who)}`);
      await expect(owner.getByRole("link", { name: new RegExp(who) })).toHaveCount(0);
    });
    await customer.context().close();
  };

  await walk("Free trial", "pro", 1);
  await walk("Starter", "starter", 2);
  await walk("Free", "free", 3);
  await walk("Pro again", "pro", 4);

  writeFileSync("test-results/audit.json", JSON.stringify({ results, broken, errors }, null, 1));
  expect(broken).toEqual([]);
  expect(errors).toEqual([]);
});
