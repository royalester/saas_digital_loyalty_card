# Konek+ Rewards: handover and what's left

Last updated: 23 December 2026.

The app works end to end for customers, staff, owners and the admin. A test version runs at https://konekplus-loyalty.vercel.app. This page lists what is still missing: outside services to connect, settings to fill in, and checks to do before real shops use it. The full build plan is in [README.md](README.md).

## What is finished

- **Customers:** join with name and mobile number, see all their cards, show a live QR, see their rewards and visits.
- **Staff:** PIN sign-in on a connected counter phone, QR scan, search by name or last 4 digits, add stamps or points, give rewards, undo, move a card to a new phone.
- **Owners:** setup, rewards editor, three card designs (Karatula, Resibo, Linya), logo and photo upload, poster, customers with win-back texts, team and phones, CSV export, Plan page with GCash/bank proof upload.
- **Admin (`/admin`):** shops, pause and resume, plan changes, payment approvals, staff help, logged single-customer lookup, settings, admin log, two-factor sign-in.
- **For everyone:** English and Filipino switch, step-by-step tours, help page, phone and computer layouts.
- **Checks:** 155 unit and database tests, 12 browser walkthroughs, and accessibility scans. GitHub runs lint, type checks, tests and a build on every push (`.github/workflows/ci.yml`).

## Outside services to connect

| # | Service | Why it's needed | Status | What to do |
|---|---|---|---|---|
| 1 | **Email sender** (for example Resend or another SMTP service) | Owner "Forgot password" emails. Supabase's built-in sender is for testing only and sends very few emails per hour. | The "Forgot password" screens are built (`/dashboard/forgot`, `/dashboard/reset`). The email service isn't connected. | Create an account, verify your domain, then enter the SMTP details in Supabase → Authentication → Emails. Also do the two Supabase steps under "Password reset setup" below. |
| 2 | **Your own domain** (for example `konekplus.ph`) | A trustworthy address for customers, and the address inside every QR poster | Not bought | Buy the domain, add it in Vercel → Project → Domains, set `APP_URL` to the new address in Vercel, then redeploy. **Do this before printing posters for real shops**, because printed QR codes keep the old address. |
| 3 | **Error monitoring** (for example Sentry, from the Vercel Marketplace) | So you hear about crashes before shop owners do | Not connected | Install it through the Vercel Marketplace. It needs a small code setup. |
| 4 | **Paid hosting plans** | Vercel's free plan doesn't allow commercial use. Supabase's free plan pauses inactive projects and has no daily backups. | Free plans | Before launch, upgrade to Vercel Pro and Supabase Pro. Check current prices first. |
| 5 | **Backups** | To recover shop data after a mistake | Comes with Supabase Pro | After upgrading, do one test restore into a spare project. |
| 6 | **GitHub → Vercel auto-deploy** | Each push to `main` then goes live by itself | Deploys are run by hand (`vercel deploy --prod`) | In Vercel → Project → Settings → Git, connect `royalester/saas_digital_loyalty_card`. |
| 7 | **Online payments** (PayMongo or Xendit) | Owners paying by card or GCash without manual checking | Not built on purpose; manual GCash/bank approval is the first version | Add later, when manual approval becomes too much work. The billing code keeps payment handling in one place, so a new provider can be added there. |
| 8 | **SMS sending** (for example Semaphore) | Sending offers without the owner's own phone | Not built on purpose. Win-back texts open the owner's own phone, so there is no SMS cost | Add later if owners ask for it. Only customers who agreed to offers can be texted. |

## Password reset setup (in Supabase, no code needed)

Owners tap **Forgot your password?** on the sign-in page, type their email and get a link. The link opens a page where they choose a new password. Admin accounts are never reset by email; reset those by hand in Supabase.

1. **Allow the link address.** In Supabase → Authentication → URL Configuration, set Site URL to the site address and add `https://konekplus-loyalty.vercel.app/**` under Redirect URLs. Add your own domain too once you have one. Without this, the email link goes to the wrong page.
2. **Recommended: make the link work on any device.** With Supabase's standard email, the link only works in the same browser where the owner asked for it. To make it work anywhere, for example asked on a computer and opened on a phone, go to Supabase → Authentication → Emails → Reset Password and change the link to:
   `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`
   The app handles both kinds of link.

## Settings to fill in (no code needed)

- **Admin account online:** run `pnpm admin:add you@example.com` once, sign in at `/admin/sign-in` and set up the authenticator app.
- **Payment details:** in `/admin` → Settings, enter your GCash number and bank account. Owners see these on their Plan page.
- **Invite code:** owners need it to sign up during the pilot. It is the `INVITE_CODE` setting in Vercel. Remove or change it when sign-up opens to everyone.
- **Plans and prices:** Free (50 customers), Starter ₱399 and Pro ₱799. Change prices, limits, features and add-ons in `/admin` → Settings. Tell shops before raising a price, as the Terms promise.

### Settings the app reads

Names only. Never put the values in git; `.gitignore` already blocks every `.env` file.

| Setting | Where it comes from |
|---|---|
| `APP_SECRET` | At least 32 random characters. Signs QR codes, staff sessions and PINs. Changing it signs every staff phone out and makes current QR codes stop working. |
| `APP_URL` | The public site address |
| `DATABASE_URL` / `POSTGRES_URL` / `POSTGRES_URL_NON_POOLING` | Set by the Supabase integration on Vercel |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `_PUBLISHABLE_KEY`) | Set by the Supabase integration |
| `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) | Set by the Supabase integration. Server only. |
| `INVITE_CODE` | You choose it |

On your computer, `.env.local` needs only `APP_SECRET`. Without `DATABASE_URL`, the app uses a local database in `.data/`.

## Before real shops use it

1. **Filipino text review:** a native speaker should read every screen in Filipino. Some words were kept in English on purpose (for example "Rewards" and "+1 stamps"). The text is in `src/i18n/fil/`.
2. **Real-phone test:** scan and stamp on a low-cost Android phone and on an iPhone, over mobile data. The goal is under 5 seconds from scan to confirmation.
3. **Legal:**
   - Have a lawyer review the privacy notice (`/privacy`) and the Terms (`/terms`) under the Data Privacy Act, and check whether you need National Privacy Commission registration.
   - Check that the name Konek+ is free to use (IPOPHL trademark, DTI/SEC, domain, Facebook page).
4. **Pilot:** run with 3 to 5 real shops, including one laundry and one milk tea shop, and adjust from their feedback.
5. **Admin "Needs your attention" list online:** it is tested on your computer but not yet on the live site, because that needs the admin two-factor sign-in.
6. **Update the live database, then deploy:** run `pnpm db:migrate:live` first (it adds the plan, reward, reminder and shop detail tables), then deploy.
7. **Tell shops on Free or Starter** what changes on their plan, before that deploy.
8. **Landing page:** the home page helps people choose where to go, but it doesn't yet explain the product to new shop owners.

## Good to know

- The project sits in OneDrive, which can slow down or lock `node_modules`. Moving it to a folder such as `C:\dev\konekplus` avoids this. It is optional.
- The local database (`.data/`) lets only one program open it at a time. Stop `pnpm dev` before running `pnpm test` or the browser tests.
- Online checks (`pnpm db:check:live`, `pnpm check:site`) delete everything they create, and they need `.env.supabase.local`.
- Customer privacy rule: the admin never sees customer lists in bulk. Looking up one customer needs a reason, and the lookup is saved in the admin log.
