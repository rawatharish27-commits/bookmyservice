# BookMyService cloud edition

The deployment unit is this directory. It is an independent Next.js app using Node 24 and SQLite. The existing repository root app and mini-services are separate and are not part of this deployment. No legacy users or bookings are imported.

## Local verification

From this directory run the following in Bash with Node 24 installed.

```sh
npm ci
npm run build
npm test
read -rs -p 'Staff password (16+ characters) ' STAFF_PASSWORD
export STAFF_PASSWORD
npm start
```

Open http://localhost:3000. Sign in through Staff sign in in the footer. Local data is stored in requests.sqlite. Use a different browser profile to simulate another customer. The integration test uses a temporary database and port 3681.

## Deploy

Use a single instance with persistent local storage and HTTPS. The included repository-level render.yaml defines a paid Render service and disk in Singapore. Review cost and data residency before creating it. Use a Render Blueprint on the branch containing these changes, enter a long random STAFF_PASSWORD in the secret field and verify the disk. Deployments after initial creation are manual. The app is not suitable for ephemeral serverless filesystems or multiple replicas.

For a Docker host, run from this directory with STAFF_PASSWORD exported as above.

```sh
docker build -t bookmyservice .
docker volume create bookings
docker run -d --restart unless-stopped --name bookmyservice -p 127.0.0.1:3000:3000 -v bookings:/data -e STAFF_PASSWORD bookmyservice
```

Terminate HTTPS at the reverse proxy. Docker defaults to secure cookies. Set COOKIE_SECURE=false only for local HTTP testing. The mounted directory must be writable by UID 1000. GET /api/desk without cookies should return HTTP 200 with an empty jobs list and staff false. Verify that a test request survives a restart, cancel it and test sign-out. Back up the volume with SQLite online backup or stop the server before copying the full data directory. Test restores before accepting customers.

## Operations

- Mumbai in Maharashtra and Palwal, Hodal, Ballabhgarh and Faridabad in Haryana share the eleven services and five daily IST slots in app/catalog.js. The next 30 days are open for requests. Address and phone are self-reported. Verify coverage, pricing, technician availability and customer consent by phone before confirming. Collect payment directly after service.
- A guest cookie links history to one browser for 180 days after the last request. Clearing cookies loses that link. Use the staff dashboard for phone support after checking identity. Customers can cancel until work begins.
- Staff can search, filter, assign, start and complete visits. Use unique, consistent technician names. The same technician cannot have two active jobs for the same date and start time. Refresh for new requests. There is no automatic dispatch, payment gateway, OTP or SMS integration.
- Staff share one password and can view all contact details. Restrict access to trusted dispatchers. Sessions expire after eight hours. Delete rows in the sessions table to revoke existing sessions during credential rotation. Configure per-IP throttling at the proxy, review privacy disclosures and set a retention and deletion schedule for personal data before public launch. The built-in limits are shared across the instance.
