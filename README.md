# BookMyService • Marketplace

This branch develops the original Next.js and Prisma project at 3e1b8fe. It keeps the service catalogue, marketplace data models, password compatibility and visual identity, and consolidates the demo pages and competing servers into one application. The guest booking app is separate and is not used here.

## Website and mobile release

The homepage is the public website and the installed app. It uses the same HTTPS origin, PostgreSQL and account session model. Hindi is the first language. The language button remembers English on the same browser. Some detailed policies, system messages and staff controls are English. The three-step demo creates no bookings. Provider estimates use the real monthly fee function and exclude materials, travel and taxes.

1. Complete Cloud deployment below using your own stable HTTPS domain. Set SUPPORT_EMAIL before inviting users. Test the owner account and both public roles on staging. The local launcher runs on a PC only. Phones connect over the internet to the hosted app.
2. Share `https://YOUR-HOST/?install=1`. **ऐप लें** generates the link and QR from the current HTTPS domain. On Android use Chrome install when offered. On iPhone use Safari → Share → Add to Home Screen → Add. Installation always needs user confirmation. This is an online PWA on iPhone. The notification worker does not cache private pages. Verify on physical devices, including low connectivity, notification permission and returning after a restart.
3. Approved providers have their own QR and WhatsApp link under मेरा काम. Use the same production host in all campaigns. Combine local referral cards with real provider listings before advertising in a city. No simulated reviews or income promises.

### Google Play release checklist

The android folder is a Trusted Web Activity. It opens this same site. The application ID is `in.bookmyservice.market`. Confirm ownership and availability before the first upload. Changing it requires updating build.gradle, the assetlinks handler and Play link together.

1. Set the GitHub Actions repository variable BMS_HOST to your public domain, e.g. `app.example.com`, without scheme or path. Run Marketplace CI via a push on your release branch. Without the variable the job tests compilation against example.invalid and skips artifact upload. For local builds use JDK 17, Android SDK 36 and Gradle 8.11.1. Run `gradle -p android bundleRelease -Psite=app.example.com -PreleaseNumber=1` from the root. Increase the version code for every upload.
2. Download the unsigned-play-bundle artifact or use android/build/outputs/bundle/release/*.aab. Create or use your private upload key outside the repository. Sign via Android Studio's Generate Signed Bundle wizard with the same site and releaseNumber Gradle properties, or run `jarsigner -keystore /private/upload.jks -signedjar signed.aab PATH_TO_UNSIGNED_AAB upload` with the correct alias. Check `jarsigner -verify signed.aab`. Never commit keys or passwords.
3. Create a Play Console app and enrol in Play App Signing. Upload to internal testing. Copy the **app signing certificate** SHA-256 fingerprint into PLAY_SHA256 on the server and redeploy. Check `https://YOUR-HOST/.well-known/assetlinks.json` returns HTTP 200 JSON with that fingerprint, no redirects. Verify Android App Links and full-screen launch on a Play-installed test device. Until verified a browser toolbar can appear.
4. Publish a reviewed privacy notice and deletion instructions including retention periods and legal contact. The site exposes policies and a support route at `/?policies=1`. Test deletion requests and operational handling. Complete identity checks, Data safety, app access, screenshots, ads declaration, content rating and required testing. Confirm Google Play billing eligibility of provider charges before releasing any payment flow. Submit for review. After publication set PLAY_LIVE=true and restart to show the Google Play link. A developer account and hosting may cost money. No credentials or production approvals are included.

### Direct sponsorship revenue

Sell a fixed monthly placement to a local business with a written agreement. For example, a ₹500 monthly placement earns ₹500 only after the sponsor pays. Set SPONSOR_NAME, SPONSOR_URL (approved HTTPS destination), and optionally SPONSOR_CITY (one exact city name, blank for all). Restart and verify the labelled placement below the home FAQ in both the website and installed app. Clear the variables when the agreement ends. Database campaigns take priority over the environment fallback. Review destinations and keep records of invoices and payments manually. No per-click revenue, third-party ad SDK, ad tracking, or automated sponsor collection is enabled.

## Revenue rules

- Customer booking is free. Providers collect the service price directly. The platform only bills completed visits confirmed by the customer. A provider/customer pair counts once per IST calendar month across all listings. Existing accounts keep the ₹149 monthly cap. Upgrading preserves their historical charges.
- New web signups get Starter. The first visit for each of the first five distinct customers is free once per provider lifetime. This includes customers first served during a paid plan. A returning customer can be charged again in another month. Each billable customer costs ₹10 up to ₹199 per month. No charge for rejected, cancelled or unconfirmed visits.
- Growth costs ₹149 and Business ₹399 for 30 days, starting on verification. During this period no new usage fees accrue. Past dues stay payable. There is no auto-renewal. Creation limits are 3, 10 and 30 listings. Expiration preserves existing listings and prevents further additions over the base limit. Business currently offers a higher listing limit, not staff payroll or inventory management.
- Paid promotion options cost ₹19 for one day, ₹99 for seven days, ₹299 for 30 days or ₹499 for a festival period of 30 days. Only approved online providers with available listings appear. Sponsored placement does not change review scores or guarantee work. One promotion and one subscription can run together.
- Admin → Commerce records bank-confirmed advertising income, AMC service share, commercial revenue, affiliate earnings, expenses and refunds. Enter a unique reference of 6–60 letters, digits or hyphens. Record only the platform share. Cash flow equals verified receipts less recorded expenses and refunds. It excludes unrecorded liabilities and taxes. A refund entry does not send money or cancel a contract. Campaigns start at midnight IST and stop before the selected end date. Counters are raw browser events, unsuitable for pay-per-click billing. Use flat rates and reconcile receipts with bank records.
- The /business page accepts enquiries via email for advertising, AMC, supplier and office partnerships. Actual contracts, fulfilment and invoicing are handled by the operator. AdSense, AdMob and inventory checkout are not connected.

### Payment setup

For manual collection set PLATFORM_UPI. Verify bank credit, payer, exact amount and UTR before approving. Usage dues appear under Revenue. Plans and promotions appear under Commerce. A repeated reference cannot be submitted for another payment. A rejected plan does not grant benefits.

For online plan checkout configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET together in the server environment. Test using sandbox credentials first. In Provider → Plans choose a product, create a hosted link, open it and return to **Verify payment**. The server checks the link, provider, product, status, currency and full amount before activation. Payment links expire after 30 minutes. Recheck expired unpaid links before creating another. Verification is user-triggered. It does not run as a background webhook. Reconcile interrupted payments manually against the gateway. Never retry a debit without checking the gateway. Disable online checkout by clearing both settings only after pending transactions are resolved. Do not offer digital purchases inside a store build until its billing rules have been reviewed.

### Staff and access

Super Admin → Users grants a staff role to a customer account. Use dedicated employee accounts. Grants and removals invalidate active sessions. ADMIN has broad operations access. FINANCE manages receipts and plans. VERIFICATION reviews work samples and listings. SUPPORT handles visits and disputes. CITY_MANAGER toggles the assigned city and announces locally. MARKETING monitors campaigns and can end ads. Changing a city manager's city requires removing their role first. Review permissions and enable independent staff MFA before public launch.

### Expo mobile builds

The mobile directory contains a React Native Expo hybrid shell for Android and iOS. It uses native sharing, link handling, safe areas, back navigation and a retry screen. The hosted website supplies sign-in, bookings, dashboards and billing through a WebView. It requires a stable HTTPS host. The existing Android TWA build remains available. Choose one Android distribution per package ID. Never upload both with competing version codes or signing identities.

1. Deploy the backend first. In mobile create an untracked .env file containing EXPO_PUBLIC_BMS_HOST=your.real.domain without a protocol or path. Never put private API keys here. Run `npm ci`, `npm run check`, then `npm start`. In GitHub Actions set BMS_HOST to the production domain before building for distribution.
2. For a signed build configure the same public host in EAS preview and production environments. From mobile run `npx eas-cli login`, `npx eas-cli init`, then `npx eas-cli build --platform android --profile preview` for an internal APK. Set version codes, production branding and signing credentials before `npx eas-cli build --platform all --profile production`. Use an Apple developer account for iOS. Set APPLE_TEAM_ID on the server and verify /.well-known/apple-app-site-association. Android uses PLAY_SHA256 as described above.
3. Test physical devices, privacy disclosures, cookie persistence, permission prompts, links, logout, lost network, payments and store policies. Expo exports validate the JS bundles only. Apple and Google can require additional native functionality or billing changes before accepting a hybrid app. A browser installation remains available from /?install=1.

Providers collect their own cash or UPI service payments and acknowledge receipt. The operator collects platform dues separately. Configure PLATFORM_UPI and a monitored SUPPORT_EMAIL. Providers pay the indicated balance and enter a unique bank reference. Check the actual bank credit, reference and exact amount before accepting in Admin → Revenue. An unverified submission is not income. Incorrect submissions can be rejected. Collect by the seventh of the next month. No automatic debit, tax calculation, automatic refund, credit or debt collection is enabled. A commercial launch needs an approved refund, tax, privacy and verification process. Do not use a service statement as a GST invoice.

## Windows पर पहली बार चलाएँ

1. Windows x64 पर Node.js 24 LTS और npm install करें। अगर Node 26.15.0 मौजूद है तो उसे रख सकते हैं। नए Command Prompt में `node -v` और `npm -v` चलाकर जाँचें। Local mode में Docker Desktop या अलग PostgreSQL installation की ज़रूरत नहीं है।
2. ZIP पर **Extract All** करें। एक छोटा, writable path चुनें, जैसे `C:\BookMyService` जहाँ START.bat, package.json और scripts साथ हों। ZIP के अंदर से फ़ाइल न चलाएँ। पुराने project के ऊपर extract न करें।
3. पहले **spawnSync docker ENOENT** मिला था? Windows को Docker executable नहीं मिला था। अगर पुराना setup कभी चला ही नहीं, तो पुराने folder का backup रखें। वही login रखने के लिए केवल पुरानी `.env` नए START.bat के पास copy करें। पुराना scripts या node_modules folder copy न करें। अगर Docker में पहले से records हैं तो नीचे Docker वाला तरीका चुनें।
4. **START.bat** पर double-click करें। साधारण user account इस्तेमाल करें। नई installation में owner email और 10 अंकों का भारतीय mobile number भरें। Launcher password बनाकर दिखाएगा और निजी `.env` में रखेगा। पहले से `.env` है तो उसमें ADMIN_EMAIL और ADMIN_PASSWORD देखें। Local setup के लिए खाली .env.example copy न करें।
5. पहली बार internet चालू रखें। npm packages और PostgreSQL 16 download होंगे, production build बनेगा और database तैयार होगा। कुछ मिनट लग सकते हैं। Ready दिखने पर [app खोलें](http://127.0.0.1:3000)। Browser अपने आप न खुले तो console वाला URL इस्तेमाल करें। [Health check](http://127.0.0.1:3000/api/health) में ok true होना चाहिए।
6. Owner email या mobile से sign in करके Account में password बदलें। Password 8–128 characters का हो सकता है। बाद में .env बदलने से मौजूदा login reset नहीं होता। .env किसी को न भेजें। POSTGRES_PASSWORD को सुरक्षित रखें।
7. काम के दौरान window खुली रखें। बंद करने के लिए Ctrl+C दबाएँ और server रुकने दें। अगले दिन उसी folder से START.bat खोलें। Data `.bms-local/postgres` में रहता है।

### Startup problems

Run these commands individually in **Command Prompt** in the folder containing START.bat. In PowerShell use `.\START.bat` instead.

| Situation | Action |
| --- | --- |
| Check the installation | `START.bat --doctor` reports Node, npm, optional Docker and data presence without showing credentials. A missing Docker message is normal in local mode. |
| Verify and exit | With the server stopped, run `START.bat --smoke`. This runs normal setup including migrations, checks health and the five service areas, then exits. |
| Web port busy | Open the existing app or stop the other process. For native mode put `PORT=3001` in .env and restart. Use the new URL. |
| Database port busy | Stop the web server first. Run `START.bat --stop` to stop this folder's portable database if still running. Set `LOCAL_DB_PORT=55433` in .env and retry. Default is 55432. |
| Missing npm, download failure or denied write | Check node and npm in a new terminal, free disk space, folder permissions, `npm ping`, network and proxy. Read the first failure above the summary. Fix the cause and rerun. Keep antivirus and TLS checks enabled. |
| Broken package cache | Stop web and database. Rename only the marker files dependencies, postgres-binaries and build inside .bms-local if present. Relaunch to reinstall and rebuild. Preserve the postgres directory. |
| Login fails or setup reports missing secrets | Check that the file is named .env, not .env.txt. Restore the matching .env from backup. Use COOKIE_SECURE=false only for local HTTP. For a failed first attempt with no data, move the incomplete .env to a private backup and relaunch. |
| Database initialization failed | Read .bms-local/postgres.log and console output. Preserve the entire data folder. If the directory is incomplete and has never held records, move it aside while stopped and retry. For existing records restore a verified backup. |
| DATABASE_URL detected | Check both Windows environment variables and .env. Remove the variable from this local session and local config for portable mode. Only use BMS_MODE=external with a dedicated, backed-up PostgreSQL test database. Setup applies migrations. |

On macOS or Linux run `sh start.sh` as a regular user with Node 24 or 26 and npm. The same flags work, e.g. `sh start.sh --doctor`. Portable packages target x64 and arm64 on macOS and Linux, and x64 on Windows. For another architecture use a supported Docker host or external database.

### Mobile and desktop

For a private test, connect both devices to trusted Wi-Fi. Run `ipconfig` on the Windows PC and find its Wi-Fi IPv4 address. Stop the app, change BIND_ADDRESS in .env to that address, for example `BIND_ADDRESS=192.168.1.20`, then restart. Allow the web port only on the private network. Open `http://192.168.1.20:3000` on the phone using your actual IP and port. Keep the PC awake. Do not expose PostgreSQL or forward router ports. Use dummy data over HTTP. Restore BIND_ADDRESS=127.0.0.1 afterwards. For real use open the hosted HTTPS URL from either device and optionally use Add to Home Screen. This is a web app.

### Optional Docker Desktop

Portable and Docker databases are separate. For an existing Compose installation, back up first, keep its original .env, Compose project name and volume. Check `docker compose ls` and `docker volume ls`. If the folder changed, set COMPOSE_PROJECT_NAME in .env to the original project name. Starting a different project can show an empty database.

1. Start Docker Desktop in Linux containers mode. In a new terminal verify `docker --version`, `docker compose version` (2.20+) and `docker info`. If missing, check PATH and reopen the terminal after installation.
2. Run `START.bat --docker`. Add `BMS_MODE=docker` to an existing .env for future double-clicks. Keep port 3000 free. Compose builds and starts both services in the background.
3. Use `docker compose ps`, `docker compose logs web`, `docker compose stop` and `docker compose start`. Never use down -v on data you need.

## Cloud deployment

1. Back up first. Provision an empty managed PostgreSQL 16 database in the selected region. Use a private TLS connection URL, URL-encode credentials and restrict database access. Local data does not transfer automatically.
2. In Render choose **New → Blueprint** and connect your copy of the repository. Select the **marketplace** branch with render.yaml at its root. Review the Singapore region and plan. The Blueprint creates only the Docker web service. If your host cannot select this branch, create a Docker Web Service manually from marketplace with repository root as context, ./Dockerfile and health path /api/health.
3. Enter DATABASE_URL, ADMIN_EMAIL, ADMIN_PHONE (10 Indian digits), ADMIN_PASSWORD (unique 8–128 characters), SUPPORT_EMAIL and PLATFORM_UPI as private host settings. Confirm COOKIE_SECURE=true and DISPATCH_WORKER=true. Configure SMTP_URL and MAIL_FROM for verification and recovery. Never upload your local .env or .bms-local. Do not set BIND_ADDRESS on the cloud service.
4. Apply the Blueprint or deploy manually. The image installs dependencies and builds Next.js. Startup runs migrations, seeds missing configuration and starts the app on the host PORT. Inspect build and startup logs. Automatic deployment is off in render.yaml. Deploy later commits manually after backup and staging checks.
5. Open `https://YOUR-HOST/api/health` and confirm HTTP 200 with ok true. Verify owner login, change the initial password, and test customer signup, provider approval, bookings, cancellations, completion, billing and recovery on staging. Enable HTTPS, monitoring, reverse-proxy limits and daily backups before public access. Free services may sleep and delay alerts. Choose an always-on worker-capable plan for reliable dispatch. Vendor fees and free-tier limits may apply.

For a native Node 24 cloud service use the same settings, install dev dependencies for Prisma and tsx, and configure the host commands below. A static host cannot run the API.

```sh
# Build
npm ci --include=dev && npm run build
# Start
npm run setup && npm start
```

ADMIN_TOTP_SECRET optionally enables a shared base32 authenticator secret for administrative sign-in. Use individual MFA through an identity proxy before multi-admin use.

## Backup and upgrade

For portable mode stop the app and run `START.bat --stop` before copying. Back up .env and the complete .bms-local/postgres directory together, encrypted outside the project. To upgrade on the same machine with the same PostgreSQL 16 platform, extract into a new folder, restore these two items at their original relative paths before first start, then launch and check sign-in and records. Keep the original stopped copy until validation. Use pg_dump and pg_restore for cross-platform transfers.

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
- Pilot by recruiting local professionals in a few PIN codes first. Publish real listings before sending locality pages and partner QR links to resident associations. Track waitlists, cancellations, completed jobs and verified platform receipts weekly. Use actual receipts for revenue reporting.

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
- The original schema retains historical wallet, commission, payout, coupon and area-manager data. The old side servers, dummy screens, franchise and AMC tools, automated wallet/payout operations, SMS, live GPS, customer gateway checkout and automated refunds are outside this release. English is complete for core operations. Hindi assistance covers navigation and selected customer and partner screens. Work-sample review is manual and is not identity verification. Direct support is required for unverified phone-only accounts that lose access.
- Run `node --test tests/launcher.mjs`, `npm run check` and `npm test`. Database tests require **a disposable database named bms_test** with migrations and seed complete and DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD exported. They insert test data. Without that URL only the pricing test runs. CI uses an isolated PostgreSQL instance and verifies the container and backup restore. Tests do not replace live bank, SMTP, push, privacy or device acceptance checks.
- Before public launch, have the operator review all fifteen policy texts, applicable GST and local consumer obligations, customer support staffing, payment instructions, refunds, retention and deletion. Verify real providers in each launch locality. Use separate staging credentials. No API keys or user data are bundled.
