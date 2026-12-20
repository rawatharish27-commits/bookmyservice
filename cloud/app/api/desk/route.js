import { DatabaseSync } from "node:sqlite";
import { randomUUID, timingSafeEqual, createHash } from "node:crypto";
import { cities, services, times, day, nextStatus } from "../../catalog";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
let connection;
function database() {
  if (connection) return connection;
  const db = new DatabaseSync(process.env.DB_FILE || "./requests.sqlite");
  db.exec(`PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, city TEXT NOT NULL, service TEXT NOT NULL,
      name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, date TEXT NOT NULL,
      time TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Requested', technician TEXT DEFAULT '',
      created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS history ON jobs(owner,created);
    CREATE UNIQUE INDEX IF NOT EXISTS slot ON jobs(technician COLLATE NOCASE,date,time)
      WHERE status IN ('Confirmed','In progress');
    CREATE UNIQUE INDEX IF NOT EXISTS duplicate ON jobs(phone,service,date,time)
      WHERE status IN ('Requested','Confirmed','In progress');
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER);
    CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, hits INTEGER, expires INTEGER);`);
  connection = db;
  return db;
}
function reply(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const error = (message, status = 400) => reply({ error: message }, status);
const hash = (value) => createHash("sha256").update(value).digest();
function issue(response, name, value, maxAge) {
  response.cookies.set(name, value, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge,
  });
  return response;
}
function limit(db, key, max) {
  db.prepare("DELETE FROM limits WHERE expires < ?").run(Date.now());
  return (
    db
      .prepare(
        "INSERT INTO limits VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
      )
      .get(key, Date.now() + 600000).hits > max
  );
}
function context(req) {
  const db = database();
  const token = req.cookies.get("staff")?.value || "";
  const owner = req.cookies.get("guest")?.value || "";
  const staff = !!db
    .prepare("SELECT 1 FROM sessions WHERE token=? AND expires>?")
    .get(token, Date.now());
  return { db, owner, staff, token };
}
export function GET(req) {
  const { db, owner, staff } = context(req);
  const fields =
    "id,city,service,name,phone,address,date,time,status,technician,created";
  const jobs = staff
    ? db.prepare("SELECT " + fields + " FROM jobs ORDER BY created DESC").all()
    : db
        .prepare(
          "SELECT " + fields + " FROM jobs WHERE owner=? ORDER BY created DESC",
        )
        .all(owner);
  return reply({ jobs, staff });
}
export async function POST(req) {
  if (
    req.headers.get("x-booking") !== "1" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return error("Invalid origin", 403);
  if (Number(req.headers.get("content-length")) > 8192)
    return error("Request too large", 413);
  const data = await req.json().catch(() => null);
  if (!data || typeof data !== "object") return error("Invalid request");
  const { db, owner, staff, token } = context(req);
  const field = (k) => (typeof data[k] === "string" ? data[k].trim() : "");
  const { action, id } = data;
  if (action === "login") {
    const secret = process.env.STAFF_PASSWORD;
    if (!secret || secret.length < 16)
      return error("Staff access needs configuration", 503);
    if (limit(db, "login", 30)) return error("Try again in ten minutes", 429);
    if (!timingSafeEqual(hash(secret), hash(field("password"))))
      return error("Incorrect password", 401);
    const key = randomUUID();
    db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO sessions VALUES (?,?)").run(
      key,
      Date.now() + 28800000,
    );
    return issue(reply({ ok: true }), "staff", key, 28800);
  }
  if (action === "logout") {
    db.prepare("DELETE FROM sessions WHERE token=?").run(token);
    return issue(reply({ ok: true }), "staff", "", 0);
  }
  try {
    if (action === "create") {
      const { city, service, date, time } = data;
      const name = field("name"),
        phone = field("phone"),
        address = field("address");
      if (
        !cities.includes(city) ||
        typeof service !== "string" ||
        !Object.hasOwn(services, service)
      )
        return error("Select a supported city and service");
      if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date < day() ||
        date > day(30) ||
        !times.includes(time) ||
        new Date(date + "T00:00Z").toJSON()?.slice(0, 10) !== date ||
        !(Date.parse(date + "T" + time + ":00+05:30") > Date.now())
      )
        return error("Choose a future time within 30 days");
      if (
        name.length < 2 ||
        name.length > 80 ||
        !/^[6-9]\d{9}$/.test(phone) ||
        address.length < 8 ||
        address.length > 300
      )
        return error("Check your name, mobile number and full street address");
      if (limit(db, "phone:" + phone, 6) || limit(db, "requests", 200))
        return error("Too many requests. Try again in ten minutes", 429);
      const guest = /^[a-f0-9-]{36}$/.test(owner) ? owner : randomUUID();
      const key = randomUUID();
      db.prepare(
        "INSERT INTO jobs(id,owner,city,service,name,phone,address,date,time,created) VALUES (?,?,?,?,?,?,?,?,?,?)",
      ).run(
        key,
        guest,
        city,
        service,
        name,
        phone,
        address,
        date,
        time,
        Date.now(),
      );
      return issue(reply({ id: key }, 201), "guest", guest, 15552000);
    }
    if (typeof id !== "string") return error("Missing reference");
    const job = db.prepare("SELECT * FROM jobs WHERE id=?").get(id);
    if (!job || (!staff && job.owner !== owner))
      return error("Request unavailable", 404);
    let technician = job.technician;
    if (action === "advance" && staff && nextStatus[job.status]) {
      if (job.status === "Requested") {
        technician = field("technician").replace(/\s+/g, " ");
        if (technician.length < 2 || technician.length > 80)
          return error("Enter the assigned technician’s name");
      }
    } else if (
      action !== "cancel" ||
      !["Requested", "Confirmed"].includes(job.status)
    )
      return error("Action unavailable", 403);
    if (data.status !== job.status)
      return error("Request changed. Refresh to continue", 409);
    const result = db
      .prepare("UPDATE jobs SET status=?, technician=? WHERE id=? AND status=?")
      .run(
        action === "cancel" ? "Cancelled" : nextStatus[job.status],
        technician,
        id,
        job.status,
      );
    return result.changes
      ? reply({ ok: true })
      : error("Request changed. Refresh to continue", 409);
  } catch (e) {
    if (e.errcode === 2067)
      return error(
        "This visit or technician is already booked for that time",
        409,
      );
    throw e;
  }
}
