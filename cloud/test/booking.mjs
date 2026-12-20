import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

test("five-city booking lifecycle on the production server", async (t) => {
  const path = await mkdtemp(join(tmpdir(), "booking-"));
  const port = 3681;
  const password = crypto.randomUUID();
  const url = "http://127.0.0.1:" + port + "/api/desk";
  const child = spawn(process.execPath, [".next/standalone/server.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      STAFF_PASSWORD: password,
      DB_FILE: join(path, "test.sqlite"),
    },
  });
  t.after(async () => {
    child.kill();
    await rm(path, { recursive: true, force: true });
  });
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) throw Error("Startup failed");
    if (
      await fetch(url)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(150);
  }
  function client() {
    let cookie = "";
    return async (body, expected = 200) => {
      const r = await fetch(url, {
        headers: {
          cookie,
          "X-Booking": "1",
          "Content-Type": "application/json",
        },
        method: body ? "POST" : "GET",
        body: JSON.stringify(body),
      });
      const result = await r.json();
      assert.equal(r.status, expected, JSON.stringify(result));
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      return result;
    };
  }
  const guest = client(),
    admin = client(),
    stranger = client();
  const fields = {
    action: "create",
    date: new Date(Date.now() + 172800000).toISOString().slice(0, 10),
    time: "11:00",
    name: "Test User",
    phone: "9000000000",
    address: "Test address",
    service: "plumber",
    city: "Mumbai",
  };
  for (const bad of [
    { city: "Delhi" },
    { service: "unknown" },
    { date: "2019-01-01" },
    { time: "24:00" },
    { phone: "bad" },
  ])
    await guest({ ...fields, ...bad }, 400);
  for (const [index, city] of [
    "Mumbai",
    "Palwal",
    "Hodal",
    "Ballabhgarh",
    "Faridabad",
  ].entries()) {
    await guest({ ...fields, city, phone: String(9000000000 + index) }, 201);
  }
  await guest(fields, 409);
  const jobs = (await guest()).jobs;
  assert.equal(jobs.length, 5);
  assert.deepEqual((await stranger()).jobs, []);
  const change = {
    action: "advance",
    id: jobs[0].id,
    status: "Requested",
    technician: "Test One",
  };
  await stranger({ ...change, action: "cancel" }, 404);
  await guest(change, 403);
  await admin({ action: "login", password: "wrong" }, 401);
  await admin({ action: "login", password });
  assert.equal((await admin()).jobs.length, 5);
  await admin(change);
  await admin(change, 409);
  await admin({ ...change, id: jobs[1].id }, 409);
  await guest({ ...change, id: jobs[1].id, action: "cancel" });
  await admin({ ...change, status: "Confirmed" });
  await admin({ ...change, status: "In progress" });
  assert.equal(
    (await guest()).jobs.find((j) => j.id === change.id).status,
    "Completed",
  );
  await admin({ action: "logout" });
  assert.equal((await admin()).jobs.length, 0);
});
