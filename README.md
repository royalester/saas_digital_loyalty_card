# Konek+ Rewards: Multi-shop Digital Loyalty SaaS Build Plan

## Context
Small Philippine shops use paper loyalty cards that customers lose, and owners can't see who stopped coming back. The SukiSpot reel validates the pitch (QR on counter, card on phone, no app download) but targets only cafes. TapSuki already offers a similar product with a free plan (50 customers) and ₱849/month Pro.

We will build one flexible platform for cafes, milk tea, laundry, barbershops, car washes, salons and retail. **Shop type is configuration, never separate code.** Our difference: fits non-cafe shops properly (kilos, loads, pesos) and helps owners win back lost customers.

**Your decisions**
- All four reward types: stamps per visit, stamps per quantity, points per peso, tiers
- Customers join with name + mobile number, no SMS code
- Billing by manual GCash/bank transfer with admin approval
- Next.js on Vercel + Supabase
- Three card themes owners can pick: Karatula (the main look for demo and marketing), Resibo and Linya. Owners can change logo, photo and accent colour only.

**Defaults I chose (easy to change)**
- 14-day Pro trial, no card needed
- Free: 50 customers, 1 branch. Starter ₱399: 500 customers, 1 branch. Pro ₱799: unlimited customers, 5 branches. Stored in the database, not in code.
- English + Taglish text
- Product name: **Konek+ Rewards**, part of the Konek+ business (NFC cards at the separate `konek-plus` Vercel project), set once in `src/config/brand.ts`. Use `konekplus` where "+" is not allowed (package, repo, domain, URLs).

## Who uses it

| User | Where | Main actions |
|---|---|---|
| Customer | `/s/[shop]`, `/wallet` | Scan, join, view cards from all joined shops, show QR |
| Staff | `/staff` | Enter PIN, scan, add stamps/points, redeem |
| Owner | `/dashboard` | Set up program, branches, staff, customers, reports, billing |
| You | `/admin` | Shops, payment approvals, plans, support, audit log |

All are mobile-first web screens in one app, installable as a PWA.

## Architecture
- **App:** Next.js 16 (App Router), TypeScript strict, Tailwind, shadcn/ui, pnpm. One modular app, no microservices.
- **Data:** Supabase Postgres, Auth (owners and admins only) and Storage (logos, private payment proofs). Drizzle for schema, migrations and queries.
- **Hosting:** Vercel functions and Supabase both in Singapore. Daily Vercel Cron job.
- **Validation/tests:** Zod, Vitest, PGlite (database tests without Docker), Playwright.

```
src/
  app/
    (marketing)/  s/[slug]/  wallet/  staff/  dashboard/  admin/
    api/cron/
  modules/              # business logic; UI only calls these
    tenants/  programs/  loyalty/  customers/  staff/
    billing/  reports/  messaging/  audit/
  db/                   # schema/, migrations/, client.ts, with-tenant.ts
  config/               # brand.ts, shop-templates.ts
  lib/                  # auth, tokens, rate-limit, money, phone
tests/                  # unit/  integration/  e2e/
```
Each module exposes `service.ts` (rules), `queries.ts` and `schema.ts` (Zod). Modules never touch each other's tables directly.

## Flexible loyalty engine (the core)
A **program** has a type plus Zod-validated JSON config. A pure function, `computeEarn(program, event, member)`, returns the units earned. A new reward type means one new calculator and settings form, not a redesign.

| Type | Example config | Staff enters |
|---|---|---|
| `visit_stamp` | 1 stamp per visit | Nothing |
| `quantity_stamp` | 1 stamp per 8 kg or per load; custom unit label | Quantity |
| `spend_points` | 1 point per ₱50; optional expiry | Amount |
| Tiers (add-on to any type) | Silver at 20 visits in 12 months, 1.5x earning | Nothing |

- One active earning program per shop in v1. The schema allows several later.
- **Rewards** are separate rows with a cost in stamps or points, so one program can offer many rewards.
- **Shop templates** (cafe, milk tea, laundry, barber, car wash, salon, retail) pre-fill program, wording and colours. All values are editable.
- Editing a program creates a new version. Earned balances are never recalculated.
- Fractions round down. Money is stored as whole centavos.

## Card themes (owner picks one)
Each theme has its own layout, lettering, stamp mark and stamping motion. A recolour of one template does not count as a theme.

| | **Resibo** | **Karatula** | **Linya** |
|---|---|---|---|
| Idea | Laundry claim stub and carbon-copy receipt | Hand-painted jeepney and shop signboards | Appointment card built around the shop's own photo |
| Layout | Tall ticket, torn edge, itemised visit rows, tear-off QR stub | Stacked full-width painted panels, shop name as a huge sign | Large photo, one oversized number, one progress line |
| Colour | Cool white paper, black ink, carbon blue, red date stamp | Enamel red, yellow, sky blue, white pinstripes | Colours led by the photo, near-white base, one accent |
| Type | Sometype Mono + Schibsted Grotesk | Bowlby One + Figtree | Familjen Grotesk only |
| Stamp | Slightly crooked inked date stamp | Painted emblem for the shop type (cup, washer, scissors) | A notch filled along the line |
| Motion | Stamp presses, ink settles | Panel is painted in from left to right | Line extends, number counts up |
| Best for | Laundry, car wash, repair | Milk tea, food, barbershop | Salon, cafe, retail |

- Any shop can use any theme. Karatula is the default; the shop template may suggest another.
- Themes cover customer screens and the printed poster. Staff, owner and admin screens keep one plain Konek+ design so they stay fast and familiar.
- Owners add a logo, photo and accent colour. Accents that make text hard to read are adjusted automatically.
- Themes change appearance only. All use the same data and support stamps, points and tiers. Points show as a total and progress, not dozens of stamps.
- Stored as `theme_id` and `theme_options` on `tenants`. Switching never affects balances. A new theme is a new folder plus a registry entry.
- Custom SVG artwork is drawn for each theme; no stock icon set on the card. Linya has a designed fallback when a shop has no photo.

## Data model

| Area | Tables |
|---|---|
| Shops | `tenants`, `branches`, `tenant_users` (owner/manager) |
| Staff | `staff` (hashed PIN), `staff_devices` |
| Customers | `wallets`, `wallet_sessions`, `memberships` (unique shop + phone), `consents` |
| Loyalty | `programs`, `program_versions`, `rewards`, `tiers`, `ledger_entries`, `balances`, `redemptions` |
| Billing | `plans`, `subscriptions`, `invoices`, `payment_submissions` |
| Platform | `platform_admins`, `audit_logs` |

Rules that protect the data:
- **Append-only ledger.** Every earn, redeem, expiry or reversal is a new row with staff, branch, device and program version. `balances` is a cached total updated in the same locked transaction.
- **Idempotency key** on every staff action, so a double tap or retry never stamps twice.
- **Shop isolation twice:** service code requires a shop ID, and Postgres row-level security enforces it. The app connects as a restricted role, and `withTenant()` sets the shop ID per transaction, which works with Supabase's transaction pooler. The public Supabase data API gets no table access.
- Wallet and admin queries that cross shops use their own narrow policies or connection, kept out of normal shop code.

## Key flows
1. **Owner setup:** sign up, choose shop type, adjust template, pick a card theme with live preview, add logo, print QR poster. Target: under 5 minutes.
2. **Customer joins:** scan, enter name and mobile, accept privacy notice, see card. A secure cookie keeps the wallet on that phone.
3. **Earn:** staff scan the customer's QR (signed, refreshes every 60 seconds) or search by mobile number, enter quantity/amount if needed, confirm.
4. **Redeem:** staff scan, pick an available reward, confirm. Balance is checked inside the transaction.
5. **Lost or new phone:** entering an existing number never opens that card. Staff check identity and issue a one-time recovery QR, which moves only that shop's card and is logged.
6. **Payment:** owner uploads proof and reference number, you approve, the plan extends once. Duplicate references are flagged.
7. **Plan ends:** 7-day grace, then the Free plan. Existing cards keep working; only new customer sign-ups over the limit are blocked.
8. **Win-back:** owner sees customers inactive for 30/60/90 days and taps to open a prefilled text on their own phone. No SMS cost to us. Only consenting customers are listed.

## Security and fraud
- Owner pairs each staff device by QR, then staff use a 4-digit PIN. Lock out after 5 wrong attempts; owner can revoke a device.
- Per-shop limits: minimum time between earns, maximum quantity/amount, manager PIN above the limit.
- Reversals need a manager and a reason, and never delete history.
- Rate limits on join, PIN and lookup (Postgres-backed at first).
- Admin accounts require two-factor login. Payment proofs open through short-lived links.
- Privacy: consent record, customer export and deletion (ledger is anonymised). Have the Data Privacy Act notice and any National Privacy Commission registration reviewed before public launch.

## Built for growth

| When needed | Add | Already prepared |
|---|---|---|
| Owners want online payment | PayMongo or Xendit | `PaymentProvider` interface; manual is the first one |
| More messaging | SMS, web push, Viber | `MessageChannel` interface; consent records |
| Better card access | Apple/Google Wallet | Stable membership IDs |
| Shops with a POS | Public API and webhooks | Service layer and idempotency keys |
| Chains or resellers | Custom domains, white label | Shop slug and theme stored as data |
| Heavy traffic | Partition ledger, read replica, summary tables | Shop-first indexes, append-only ledger |

These are **not** in v1. Native apps and AI features are also left out.

## Build phases
Each phase ends with something usable and its tests passing.

0. **Foundation:** first save this full plan as `README.md` in the project root, then scaffold (keeping that README), Git, linting, CI on GitHub Actions, Supabase and Vercel connected, dev and production separated.
   **Design gate:** before any UI code, build static mockups of all three themes (join page, card, reward, poster) at phone size with real cafe, laundry and salon content. You approve or adjust them.
1. **Shops and isolation:** schema, row-level security, owner login, onboarding, templates, branches.
2. **Loyalty engine:** all four types, ledger, rewards, program editor with live preview.
3. **Customer and staff:** join, wallet, rotating QR, scanner, PIN, earn, redeem, reversal, recovery. **Pilot-ready demo.**
4. **Owner tools:** customer list, repeat and inactive reports, win-back, staff activity, QR poster PDF, CSV export.
5. **Billing and admin:** plans, limits, trial, payment approval, admin panel, audit log.
6. **Launch:** landing page, privacy and terms, error monitoring, backups with a restore test, accessibility and slow-phone checks.

**Suggestion:** after phase 3, pilot with 3-5 real shops, including one laundry and one milk tea shop, and adjust before finishing phases 4-6.

## Critical files
- `src/db/with-tenant.ts` and row-level security migrations: shop isolation
- `src/modules/programs/engine.ts`: earning calculations
- `src/modules/loyalty/service.ts`: earn, redeem, reverse
- `src/lib/tokens.ts`: customer QR, recovery and device tokens
- `src/config/shop-templates.ts`: shop types
- `src/themes/{resibo,karatula,linya}/` and `src/themes/registry.ts`: card themes
- `src/modules/billing/entitlements.ts`: the only place plan limits are checked

There is no existing code to reuse; the project folder is empty.

## Needed from you
- **Vercel and Supabase accounts.** I will install the Vercel CLI and add Supabase through the Vercel Marketplace; you complete the login steps. This comes first, before app code.
- **Move the project out of OneDrive**, for example to `C:\dev\konekplus`. OneDrive sync often locks or slows `node_modules`. I will use the current folder if you prefer.
- **Budget:** free tiers are fine for development. For launch, plan on paid Vercel (commercial use) and paid Supabase (backups, no pausing). Confirm current prices before launch.
- Before launch: domain, GCash/bank details, and a check that the name Konek+ is free to use (IPOPHL trademark, DTI/SEC, domain, Facebook page).

## Verification
- **Unit:** every program type, rounding, tier multipliers, expiry, plan limits.
- **Isolation:** for every shop-owned table, shop A cannot read or write shop B's rows, even when the query omits the shop filter.
- **Concurrency** (against the dev Supabase project): 20 simultaneous identical earns create one entry; two simultaneous redemptions of one reward give one success. `balances` always equals the ledger sum.
- **End-to-end in Playwright:** sign up as a laundry, choose "1 stamp per 8 kg", customer joins, staff enter 24 kg, card shows 3 stamps, redeem, reverse. Repeat for a cafe (visits) and salon (points + tier).
- **Themes:** screenshot tests of every theme with stamps, points and tiers, at 360 px and 430 px, with long shop names, empty and full cards. Check contrast, reduced motion, the ₱ sign in each font, and QR scanning from screen and printed poster.
- **Security:** expired QR rejected, wrong-PIN lockout, existing number does not expose a card, revoked device blocked.
- **Billing:** submit proof, approve twice, plan extends once; expiry falls back to Free with cards still working.
- **Real devices:** scan and stamp on a low-cost Android phone and an iPhone over mobile data. Target: under 5 seconds from scan to confirmation.

---

## Progress

| Phase | Status |
|---|---|
| 0 Foundation | Done. Vercel and Supabase connected, both in Singapore |
| Design gate | Approved. Source: `design/theme-mockups.html` |
| 1 Shops and isolation | Done. Owners sign up with an invite code during the pilot. Forgot-password screens built; reset emails need an email service (see HANDOVER.md) |
| 2 Loyalty engine | Rules, ledger, rewards, levels and the owner's editor done |
| 3 Customer and staff | Join, wallet, live card, PIN, scanner, earn, redeem, undo and card transfer done. Test version online at https://konekplus-loyalty.vercel.app. Real-phone testing to do |
| 4 Owner tools | Overview, customers, win-back texts, team, phones, card design, logo and photo upload, poster and CSV export done |
| 5 Billing and admin | Admin panel at `/admin` (shops, pause, plan changes, staff help, owner accounts, logged customer lookup, payments, settings, admin log) and owner Plan page with GCash/bank proof upload done. Your payment details still to be entered in admin Settings |
| Easy navigation | English/Filipino switch, tours, search, help page and new layouts for every role done |
| 6 Launch | Privacy notice and Terms in English and Filipino (`/privacy`, `/terms`), owners agree at sign-up, customers and owners can stop offer texts or erase a card, and a daily job erases cards with no visit for 2 years. Still to do: company details in `src/config/brand.ts`, a legal review, `CRON_SECRET` on Vercel. See [HANDOVER.md](HANDOVER.md) for outside services to connect |

## Admin accounts

Online, run `pnpm admin:add you@example.com` once. A new account gets a random password shown only in your terminal. Sign in at `/admin/sign-in`; the first time, you set up an authenticator app (Google or Microsoft Authenticator), which is then asked for at every sign-in. Customer names and numbers are never listed in bulk for admins: one customer can be looked up for a support case, with a reason that goes in the admin log.

## Run it on your computer

```
pnpm install
pnpm db:migrate
pnpm dev
```

Then open http://localhost:3000/demo to try the three sample shops as a customer, staff or owner, or open the admin panel. That page exists only on your computer.

`.env.local` needs `APP_SECRET` (see `.env.example`). Without `DATABASE_URL`, the app uses a local database in `.data/`. Phone cameras only work over HTTPS, so test scanning on a real phone after the first deploy.

Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` (after `pnpm build`).

Online checks, which remove everything they create: `pnpm db:check:live` (safety rules on the real database) and `pnpm check:site` (the whole flow on the live website). Both need `.env.supabase.local`; `check:site` also reads the invite code from `.data/invite-code.txt`.
