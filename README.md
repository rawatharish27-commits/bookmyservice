# BookMyService • Marketplace

This branch develops the original Next.js and Prisma project at 3e1b8fe. It keeps the service catalogue, marketplace data models, password compatibility and visual identity, and consolidates the demo pages and competing servers into one application. The guest booking app is separate and is not used here.

## Revenue rules

Customers pay no platform booking fee. A provider owes ₹10 for each distinct customer account whose first completed visit with that provider falls in the calendar month (India time). The monthly ceiling is ₹149 per provider across listings and cities. Count resets at midnight IST on the first. No subscription commitment or auto-debit. Zero completed work means zero fee. A repeat customer counts again in a different month. The fifteenth distinct customer adds ₹9 and later customers add zero. Charges are entered only on customer confirmation. A cancelled or rejected request adds nothing. Each provider/customer/month pair is unique and the database serialises fee calculation.

Providers collect their own cash or UPI service payments and acknowledge receipt. The operator collects platform dues separately. Configure PLATFORM_UPI and a monitored SUPPORT_EMAIL. Providers pay the indicated balance and enter a unique bank reference. Check the actual bank credit, reference and exact amount before accepting in Admin → Revenue. An unverified submission is not income. Incorrect submissions can be rejected. Collect by the seventh of the next month. No automatic debit, tax calculation, automatic refund, credit or debt collection is enabled. A commercial launch needs an approved refund, tax, privacy and verification process. Do not use a service statement as a GST invoice.

## Local • laptop and mobile

1. Install Node.js 24 and Docker Desktop with Compose v2 and start Docker. Extract the whole ZIP to a writable folder. Windows users open START.bat. macOS or Linux users run sh start.sh. The launcher asks for owner email and mobile on first use, creates .env, generates a unique password and database secret, builds and starts both services. It opens http://localhost:3000. The first build requires internet. Keep .env private.
2. Sign in with the owner email or 10-digit mobile. Change the initial password in Account. The application minimum is 8 characters, maximum 128. Choose a long unique passphrase. The bootstrap password only creates the first owner. Updating .env does not change an existing password. Clear ADMIN_PASSWORD after bootstrap if desired. Never delete POSTGRES_PASSWORD or change it without rotating the actual database password.
3. For a phone on a trusted private Wi-Fi network, change BIND_ADDRESS in .env to the computer's LAN address and run docker compose up -d. Open http://COMPUTER-LAN-IP:3000 on the phone. Allow only private-network access. The computer and Docker must stay on. Local HTTP is for dummy test data only. Use HTTPS for real accounts. For a hosted app, open the same public HTTPS address on mobile and desktop. Use Add to Home Screen if supported. The app requires internet and is not a native APK.
4. Stop with docker compose stop and restart with docker compose start. Do not remove volumes. Use docker compose logs web for diagnostics. Direct Node alternative with an existing PostgreSQL 16 database and .env configured: npm ci, npm run build, npm run setup, npm start. For HTTP localhost set COOKIE_SECURE=false. Restart after changing server secrets.

## Cloud • one web service + managed PostgreSQL

Provision a private PostgreSQL 16 database and point DATABASE_URL at its TLS connection string. Create a Docker web service using this directory as the build context. The supplied Dockerfile runs migrations, seeds configuration once, then starts Next.js using PORT (default 3000). No public database port is needed. With a native Node host use Node 24, install dev dependencies for Prisma and tsx, build with npm ci --include=dev and npm run build, start with npm run setup && npm start. A static host cannot run this app.

Set ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD, COOKIE_SECURE=true, SUPPORT_EMAIL and PLATFORM_UPI through host secrets. Optional SMTP_URL and MAIL_FROM enable email verification and recovery. ADMIN_TOTP_SECRET accepts a base32 authenticator secret for administrative logins. It is shared if multiple admins exist. Restrict administrative access and use individual MFA through an identity proxy before a multi-admin launch. Test the owner login before removing bootstrap credentials. Use an HTTPS domain, request limits, rate limits at the reverse proxy, database backups, monitoring and a privacy-reviewed hosting region. GET /api/health should return HTTP 200. Test signup, KYC, paid balance reconciliation, cancellation and restore on staging first. Hosting, domain, SMS, email and bank costs depend on your vendors.

## Backup and upgrade

Back up before upgrading. With Compose use the following from a shell supporting binary redirect, e.g. Bash or cmd.exe.

```sh
docker compose exec -T db pg_dump -U postgres -Fc bookmyservice > before-upgrade.dump
docker compose exec -T db createdb -U postgres restore_check
docker compose exec -T db pg_restore -U postgres --exit-on-error -d restore_check < before-upgrade.dump
```

Encrypt backups outside the app folder, schedule daily snapshots and test restores. Use a new database for restore. Switch traffic only after checking row counts and account access. Revoke restored sessions before launch. Managed hosts should use point-in-time recovery. The new baseline migration targets **empty PostgreSQL**. The original development SQLite file had no user, booking or service records. Never run migrations against an unknown populated schema. External production data, old Supabase and guest SQLite data require inventory and a staged migration before cutover.

## Operations

- Customer: explore before login, save professionals, select a service, PIN, address and IST slot. Approve or reject price changes. Confirm completion only after work. Rate completed visits. Report problems from the booking.
- Provider: register with the partner checkbox or open Provider from a customer account. Submit a work sample only, not an identity document. A reviewer checks details and may request corrections. Add price, weekly hours, city and optional PIN coverage. An admin publishes each listing. Share your profile by QR or WhatsApp. Mark holidays, pause listings and review dues in Provider. Use a distinct listing per category and city.
- Operator: approve profiles and listings separately, inspect flagged issues, monitor unserved demand, toggle locations and categories, review account access and record bank credits. Account closure is a manual request sent to administrators. Check open jobs and legal retention obligations before blocking, exporting or removing records.
- Pilot by recruiting local professionals in a few PIN codes first. Publish real listings before sending locality pages and partner QR links to resident associations. Track waitlists, cancellations, completed jobs and verified platform receipts weekly. At ₹149 per active provider the maximum monthly gross for 100 providers is ₹14,900 before costs. The cap is an introductory pricing assumption, not a revenue forecast.

## Dispatch, alerts and deployment choices

The Docker image runs DISPATCH_WORKER=true. For direct Node, set it in the host environment. Run exactly one always-on worker replica. Every minute it checks pending offers. The customer can opt into replacement when a provider declines a pending request or has not accepted after 30 minutes. The match requires the same city, compatible PIN coverage, a working day, available slot, same category and at most the current price. The worker prioritises fewer completed jobs then rating, excludes previous declines and skips disputed or open-quote jobs. Manual selection stays available. When no replacement qualifies, the operator and customer see an alert. A category match does not guarantee identical scope. Confirm scope before starting.

In-app alerts need no third party. The active page refreshes about every 45 seconds when the user is not typing. Optional system notifications require an HTTPS origin, browser support and consent. Run npx web-push generate-vapid-keys locally and place the public/private pair and operations contact in VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_EMAIL. Never share the private key. Restart, sign in and choose Alerts → Enable device alerts. Sign-out revokes that session's subscription. Generic notifications contain no visit or payment details. Delivery depends on the browser and service. Supported push endpoint hosts are listed in src/modules/push.ts.

**Optional low-cost pilot:** Create a managed PostgreSQL instance first. In Render, choose New Blueprint, select the marketplace branch or your own copy, review render.yaml and enter host secrets. The blueprint requests the free web plan and uses an external database. Check current availability, data residency (Singapore in the template), memory and pricing before proceeding. Sleeping or suspended services delay dispatch and push. Use an always-on service for commercial traffic. Use your own domain, HTTPS and a private, backed-up database. The same host serves laptops and mobile browsers. No subscription debit occurs from this software.

## Import from original SQLite • staging only

The optional scripts/import-sqlite.mjs targets the original Prisma table names, not a guest requests.sqlite or arbitrary Supabase schema. First back up and freeze the source. Run on Node 24 with the DATABASE_URL environment variable set to a **fresh, disposable PostgreSQL** staging database. Before seeding run npm ci, npx prisma generate, npx prisma migrate deploy and then:

```sh
node scripts/import-sqlite.mjs /absolute/path/to/original.db
npm run setup
```

The script reads SQLite in read-only mode, checks integrity, rejects unexpected tables, requires an empty target, checks counts inside a single transaction and preserves original IDs. It excludes visitor tracking and reset tokens, clears booking OTPs and pauses imported services. Verify permissions, prices, pending orders, service PINs and old policy content manually before cutover. Historical platform fees are not recomputed. Do not import legacy financial balances into active billing without reconciliation. Keep the previous database and deployment available for rollback.

## Release scope and checks

- src/app handles routes, src/components holds the role dashboards and forms, src/modules owns authorisation, search, operations, bookings, dispatch, fees and notifications. The original Prisma schema remains in prisma/schema.prisma. All deployment paths use one Node application and PostgreSQL.
- The previous pages had client-selected roles, simulated activity, hardcoded prices and duplicate server paths. These have been consolidated into authenticated workflows. Listing prices come from providers. The previous customer percentage fee is disabled. Search and booking support Mumbai, Palwal, Hodal, Ballabhgarh and Faridabad. PIN matching uses provider input. No GPS or live distance calculation occurs.
- The original schema retains historical wallet, commission, payout, coupon and area-manager data. The old side servers, dummy screens, franchise and AMC tools, automated wallet/payout operations, SMS, live GPS, gateway checkout and automated refunds are outside this release. English is complete for core operations. Hindi assistance covers navigation and selected customer and partner screens. Work-sample review is manual and is not identity verification. Direct support is required for unverified phone-only accounts that lose access.
- Run npm run check and npm test. Database tests require **a disposable database named bms_test** with migrations and seed complete and DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD exported. They insert test data. Without that URL only the pricing test runs. CI uses an isolated PostgreSQL instance and verifies the container and backup restore. Tests do not replace live bank, SMTP, push, privacy or device acceptance checks.
- Before public launch, have the operator review all fifteen policy texts, applicable GST and local consumer obligations, customer support staffing, payment instructions, refunds, retention and deletion. Verify real providers in each launch locality. Use separate staging credentials. No API keys or user data are bundled.
