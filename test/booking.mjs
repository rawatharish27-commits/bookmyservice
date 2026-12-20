import { DatabaseSync } from "node:sqlite";
import { snapshot } from "../backup.mjs";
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
  const password = crypto.randomUUID(),
    technicianPassword = crypto.randomUUID();
  const url = "http://127.0.0.1:" + port + "/api/desk";
  const child = spawn(process.execPath, [".next/standalone/server.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      STAFF_PASSWORD: password,
      TECHNICIANS: JSON.stringify({
        "Test One": technicianPassword,
        "Test Two": crypto.randomUUID(),
      }),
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
    price: "499",
    revision: 0,
  };
  await stranger({ ...change, action: "cancel" }, 404);
  await guest(change, 403);
  await admin({ action: "login", password: "wrong" }, 401);
  await admin({ action: "login", password });
  assert.equal((await admin()).jobs.length, 5);
  const tech = client();
  await tech({
    action: "login",
    account: "Test One",
    password: technicianPassword,
  });
  assert.equal((await tech()).jobs.length, 0);
  await admin({ ...change, technician: "Unlisted" }, 400);
  await admin({ ...change, price: "-1" }, 400);
  await admin(change);
  assert.equal((await tech()).jobs.length, 1);
  await tech({ ...change, id: jobs[1].id }, 404);
  assert.equal((await guest()).jobs.find((j) => j.id === change.id).price, 499);
  await tech(
    { ...change, status: "Confirmed", revision: 1, action: "cancel" },
    403,
  );
  await guest({
    ...change,
    id: jobs[2].id,
    action: "reschedule",
    date: fields.date,
    time: "13:00",
  });
  await admin({ ...change, id: jobs[2].id }, 409);
  assert.equal((await admin({ action: "list", city: "Hodal" })).total, 1);
  assert.equal((await admin({ action: "list", lookup: "Plumbing" })).total, 5);

  await admin(change, 409);
  await admin({ ...change, id: jobs[1].id }, 409);
  await guest({ ...change, id: jobs[1].id, action: "cancel" });
  await tech({ ...change, status: "Confirmed", revision: 1 }, 400);
  const db = new DatabaseSync(join(path, "test.sqlite"));
  db.prepare("UPDATE jobs SET date='2020-01-01' WHERE id=?").run(change.id);
  await tech({ ...change, status: "Confirmed", revision: 1 });
  await tech({ ...change, status: "In progress", revision: 2 });
  assert.equal(
    (await guest()).jobs.find((j) => j.id === change.id).status,
    "Completed",
  );
  const feedback = {
    ...change,
    status: "Completed",
    revision: 3,
    action: "rate",
    rating: 5,
  };
  await admin(feedback, 403);
  await guest(feedback);
  await guest({ ...feedback, revision: 4 }, 403);
  for (let i = 0; i < 17; i++)
    await guest({ ...fields, phone: String(9100000000 + i) }, 201);
  assert.equal((await admin()).jobs.length, 20);
  assert.equal((await admin({ action: "list", page: 1 })).jobs.length, 2);
  assert.equal((await fetch(url, { method: "POST", body: "{}" })).status, 403);
  assert.equal((await tech()).total, 0);
  assert.equal(
    db.prepare("SELECT count(*) AS n FROM events WHERE job=?").get(change.id).n,
    5,
  );
  const saved = await snapshot(join(path, "test.sqlite"), path);
  const restored = new DatabaseSync(saved);
  assert.equal(restored.prepare("SELECT count(*) AS n FROM jobs").get().n, 22);
  assert.equal(
    restored.prepare("SELECT count(*) AS n FROM sessions").get().n,
    0,
  );
  restored.close();
  db.close();
  await admin({ action: "logout" });
  assert.equal((await admin()).jobs.length, 0);
});
