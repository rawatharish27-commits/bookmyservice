# BookMyService

एक app, एक API और एक SQLite database। Mumbai (Maharashtra) और Palwal, Hodal, Ballabhgarh, Faridabad (Haryana) में 11 तरह की home visits की request ली जा सकती है। किसी शहर में असली availability और price की पुष्टि dispatch team करती है।

## चलाने का तरीका

ZIP खोलने के बाद इसी folder में Node.js 24 और npm के साथ Bash में चलाएँ।

```sh
npm ci
npm run build
npm test
read -rs -p 'Dispatch password (16+ characters) ' STAFF_PASSWORD
export STAFF_PASSWORD
npm start
```

http://localhost:3000 खोलें। Local HTTP केवल testing के लिए है। npm run dev development server चलाता है। Password अपने secret manager में रखें। Repository में कोई default password नहीं है। Docker में 16 से छोटे password पर startup रुकता है।

## काम कैसे होगा

1. ग्राहक शहर, सेवा, पता और अगले 30 दिनों में IST slot चुनता है। My visits में reference, status और confirmed price मिलते हैं। Browser की private cookie आखिरी request के 180 दिन बाद खत्म होती है। Cookies हटने या device बदलने पर history नहीं दिखेगी। Shared device पर customer details save न करें।
2. Footer से Staff sign in खोलें। Account **dispatch** और STAFF_PASSWORD इस्तेमाल करें। City, name, phone, reference, service, date या technician से काम खोजें। ग्राहक से फोन पर address, rate और availability तय करके technician और पूरे रुपये में price डालें। Confirm करने से पहले local roster जाँचें।
3. अलग technician logins के लिए hosting secrets में TECHNICIANS को JSON object रखें। हर key technician का unique नाम और value उसका अलग 16+ character random password है। नाम में extra spaces न रखें। dispatch नाम reserved है। एक ही नाम दूसरे व्यक्ति को न दें। Configuration खाली रहने पर dispatcher स्वयं technician का नाम डालता है और progress update करता है।
4. Technician को सिर्फ अपनी confirmed और in-progress visits मिलती हैं। Scheduled time आने पर start करें। काम पूरा होने पर Complete करें। ग्राहक सीधे भुगतान करता है और एक बार rating दे सकता है। कीमत केवल सहमत राशि है। Payment receipt या payment verification इसमें शामिल नहीं है।
5. काम शुरू होने से पहले ग्राहक या dispatcher cancel या reschedule कर सकते हैं। नई तारीख या समय से पुरानी कीमत और assignment हटते हैं और फिर से confirmation चाहिए। Network error पर retry से पहले My visits refresh करें। Booking reference अपने आप में पहचान का प्रमाण नहीं है।
6. Staff session आठ घंटे में समाप्त होता है। Password बदलने पर पुराना session अमान्य होता है। काम के बाद sign out करें। Lost device या cookie के लिए ग्राहक की पहचान और फोन independently verify करने के बाद ही dispatch सहायता दे।

## Deployment

Use one Node 24 container with HTTPS and a persistent local filesystem. render.yaml is a paid Render Blueprint in Singapore. Review cost, customer consent and data residency before provisioning. Set STAFF_PASSWORD in the host's secret field and optionally add TECHNICIANS. Keep COOKIE_SECURE=true on HTTPS, attach /data writable by UID 1000 and use DB_FILE=/data/requests.sqlite. Deployments after initial creation are manual. A plain Node host also needs these settings. Never store the database under public, .next or the release directory.

```sh
docker build -t bookmyservice .
docker volume create bookings
docker run -d --restart unless-stopped --name bookmyservice -p 127.0.0.1:3000:3000 -v bookings:/data -e STAFF_PASSWORD bookmyservice
```

Proxy HTTPS to 127.0.0.1:3000. The container defaults to secure cookies. Only use COOKIE_SECURE=false when testing locally on HTTP. Check GET /api/desk for HTTP 200 and an empty jobs list without cookies. Make a test visit, restart, verify it is still visible and cancel it. Configure per-IP throttling, request size limits, disk and uptime alerts, privacy notices and retention rules before accepting real customers. Monitor disk space and errors. The in-app request limits are shared per instance and per phone or account. SQLite is intended for one instance. Use a managed database migration before multi-instance scaling.

## Backup, restore and upgrade

- Set DB_FILE to the actual database path. Run `npm run backup -- /existing/protected/directory` or `docker exec bookmyservice node backup.mjs /data`. Schedule regular snapshots, encrypt them and copy them off the host. Snapshots contain personal information. Session and rate-limit records are removed. The command checks integrity and foreign keys before publishing the file.
- To restore, stop the app. Keep the old database and its WAL and SHM files together for rollback. Copy a verified snapshot to a **new** writable path, change DB_FILE, start the app and check visit counts and customer access. Never mix old WAL files with a restored database.
- Back up before upgrade. The previous cloud requests.sqlite schema upgrades automatically on first use. Visits are retained and staff sign-in is required again. A Prisma custom.db, Supabase or PostgreSQL database requires separate mapping and export. Never point this release at those stores.

## Audit और सीमाएँ

Baseline c023fc1 की सभी 899 tracked files को byte scan और duplicate comparison में शामिल किया गया। 866 अलग contents, 33 अतिरिक्त copies और 392 skills files मिलीं। Text scan में 210,400 lines थीं। यह automated inventory और मुख्य workflows की manual review है। हर line का manual audit या हर पुराने module का runtime test नहीं हुआ।

| समस्या | इस release में बदलाव |
|---|---|
| अलग root और cloud apps, दूसरे backend services, पुराने Bun scripts और गलत deployment instructions | एक root, एक npm lockfile, एक Node runtime, एक build और CI workflow |
| Demo data, Palwal-only messaging, fake live activity, placeholder phone और unverified claims | पाँच शहरों की shared catalog और saved visits से dashboard |
| एक जैसी images, unused services, screenshots, skills और generated files | इस्तेमाल की गई 12 WebP images, lazy loading, लगभग 348 KB public folder |
| Bundled development DB, certificate, PID और logs | package से हटे। Git history में पुरानी files बनी रहती हैं। किसी पुराने secret का इस्तेमाल हुआ हो तो rotate करें। |
| पुरानी SQLite search में unsupported case-insensitive mode, build में errors ignore, lint failure छिपना | पुराना code path हटाया। Parameterized SQL, production build, npm audit और tests CI में fail होने पर workflow रुकता है। |
| सारे customer records browser पर भेजना | server-side permissions, search, counts और 20 records per page |
| गलत city, phone, past time, duplicate requests और technician conflicts | input validation, IST slot checks, exact-slot unique indexes और एक समय पर केवल एक active job per technician |
| पुरानी dashboard state से accidental overwrite, अधूरा database update | revision checks, transaction, audit events और schema version |
| Unrestricted staff access, raw session tokens, बड़े request bodies | assigned visits only for technicians, stored token hashes, session expiry, bounded body और request limits |
| कीमत, समय बदलना, feedback और backup की कमी | quote, reschedule, rating और verified SQLite snapshot |
| Keyboard navigation, focus और heading order | skip link, visible focus, accessible dialog, labels, live messages, mobile और reduced-motion styles |

पुराना code Git commit c023fc1 में उपलब्ध है। उसका अलग frontend, Prisma/Hono APIs, customer accounts, provider onboarding/KYC, payments, wallets, disputes, franchise, referrals, live GPS, SMS और OTP इस हल्के release में port नहीं किए गए हैं। पुराने bundled custom.db में User, Service और Booking tables खाली थीं। कोई external production records नहीं पढ़े या migrate किए गए। Technician travel time, varying service duration, local stock और address verification का निर्णय dispatch को करना है। Shared dispatch password में individual dispatcher attribution नहीं मिलता।

## Source map and checks

- app/catalog.js defines cities, services, time slots and status transitions.
- app/page.js, layout.js and style.css implement the customer and staff screens.
- app/api/desk/route.js handles permissions, search and actions. app/database.mjs owns SQLite migrations and transaction history.
- test/booking.mjs exercises the compiled server, five cities, invalid inputs, authorization, conflicts, stale edits, assignment, completion, ratings, pagination and snapshot checks. test/migration.mjs checks the previous cloud schema. Tests use disposable storage and loopback port 3681.
- Browser checks covered booking, confirmation, rescheduling and cancellation. Automated axe checks at 320px covered home, booking dialog, My visits and dispatch. A manual assistive-technology audit and real-provider acceptance testing remain open.
