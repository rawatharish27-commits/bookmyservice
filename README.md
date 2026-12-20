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
