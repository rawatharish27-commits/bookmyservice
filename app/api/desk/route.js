import { randomUUID, timingSafeEqual, createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { database, digest, updateJob } from "../../database.mjs";
import {
  cities,
  services,
  statuses,
  nextStatus,
  validSlot,
  visitStarted,
  pageSize,
} from "../../catalog";

export const dynamic = "force-dynamic";
const reply = (data, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const error = (message, status = 400) => reply({ error: message }, status);
const stale = () => error("Visit changed. Refresh before trying again.", 409);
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
function limited(db, key, max) {
  db.prepare("DELETE FROM limits WHERE expires<=?").run(Date.now());
  return (
    db
      .prepare(
        "INSERT INTO limits VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
      )
      .get(digest(key), Date.now() + 600000).hits > max
  );
}
function roster() {
  const config = JSON.parse(process.env.TECHNICIANS || "{}");
  if (!config || typeof config !== "object" || Array.isArray(config))
    throw Error("Invalid technician configuration");
  const names = new Set();
  for (const [name, value] of Object.entries(config)) {
    const key = name.toLowerCase();
    if (
      names.has(key) ||
      key === "dispatch" ||
      name !== name.trim().replace(/\s+/g, " ") ||
      name.length < 2 ||
      name.length > 80 ||
      !/\p{L}/u.test(name) ||
      typeof value !== "string" ||
      value.length < 16
    )
      throw Error("Invalid technician configuration");
    names.add(key);
  }
  return config;
}
function account(name) {
  if (name === "dispatch") return process.env.STAFF_PASSWORD;
  const config = roster();
  return Object.hasOwn(config, name) ? config[name] : null;
}
function context(req) {
  const db = database();
  const cookie = req.cookies.get("staff")?.value || "";
  const guest = req.cookies.get("guest")?.value || "";
  const token = digest(cookie);
  const session = db
    .prepare("SELECT account,binding FROM sessions WHERE token=? AND expires>?")
    .get(token, Date.now());
  const user = session?.account || "";
  const active =
    user &&
    account(user) &&
    session.binding ===
      createHmac("sha256", account(user)).update(token).digest("hex");
  return {
    db,
    token,
    guest,
    owner: digest(guest),
    user: active ? user : "",
    staff: !!active,
    tech: active && user !== "dispatch" ? user : "",
  };
}

function list(ctx, data = {}) {
  const { db, owner, staff, tech } = ctx;
  const conditions = [],
    args = [];
  if (!staff) {
    conditions.push("owner=?");
    args.push(owner);
  }
  if (tech) {
    conditions.push("technician=? AND status IN ('Confirmed','In progress')");
    args.push(tech);
  }
  if (staff && cities.includes(data.city)) {
    conditions.push("city=?");
    args.push(data.city);
  }
  const term =
    typeof data.lookup === "string"
      ? data.lookup.trim().slice(0, 80).toLowerCase()
      : "";
  if (term && staff) {
    const matches = Object.keys(services).filter((k) =>
      services[k].toLowerCase().includes(term),
    );
    conditions.push(
      "(instr(lower(id||' '||name||' '||phone||' '||technician||' '||date),?)>0 OR service IN (" +
        matches.map(() => "?").join(",") +
        "))",
    );
    args.push(term, ...matches);
  }
  const where = () =>
    conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  const counts = { All: 0 };
  for (const row of db
    .prepare(
      "SELECT status,count(*) AS n FROM jobs" + where() + " GROUP BY status",
    )
    .all(...args)) {
    counts[row.status] = row.n;
    counts.All += row.n;
  }
  const status = statuses.includes(data.status) ? data.status : "All";
  if (status !== "All") {
    conditions.push("status=?");
    args.push(status);
  }
  const total = counts[status] || 0;
  const page = Math.min(
    Math.max(0, Math.ceil(total / pageSize) - 1),
    Number.isSafeInteger(data.page) && data.page > 0 ? data.page : 0,
  );
  const jobs = db
    .prepare(
      "SELECT id,city,service,name,phone,address,date,time,status,technician,created,revision,price,rating FROM jobs" +
        where() +
        " ORDER BY created DESC,id DESC LIMIT ? OFFSET ?",
    )
    .all(...args, pageSize, page * pageSize);
  return reply({
    jobs,
    counts,
    total,
    page,
    staff,
    tech: tech || "",
    roster:
      staff && !tech
        ? Object.keys(roster()).filter((n) => n !== "dispatch")
        : [],
  });
}
function failure(e) {
  if (e.errcode === 2067)
    return error("A visit or technician is already booked at that time.", 409);
  console.error("Booking storage error", e.code || e.name);
  return error(
    "Storage unavailable. Refresh to check your visits before retrying.",
    503,
  );
}
export function GET(req) {
  try {
    return list(context(req));
  } catch (e) {
    return failure(e);
  }
}
async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req.body || []) {
    size += chunk.length;
    if (size > 8192) return null;
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
export async function POST(req) {
  if (
    req.headers.get("x-booking") !== "1" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return error("Invalid origin", 403);
  let data;
  try {
    data = await readBody(req);
  } catch {
    return error("Invalid JSON");
  }
  if (data === null) return error("Body too large or empty", 413);
  if (typeof data !== "object" || Array.isArray(data))
    return error("Invalid request");
  try {
    return handle(context(req), data);
  } catch (e) {
    return failure(e);
  }
}
function handle(ctx, data) {
  const { db, owner, staff, tech, token, user, guest } = ctx;
  const field = (k) => (typeof data[k] === "string" ? data[k].trim() : "");
  const { action, id, date, time } = data;
  if (action === "list") return list(ctx, data);
  if (action === "login") {
    const name = field("account") || "dispatch";
    if (limited(db, "login:" + name, 30) || limited(db, "login", 300))
      return error("Too many attempts. Try later.", 429);
    const secret = account(name);
    if (
      typeof secret !== "string" ||
      secret.length < 16 ||
      !timingSafeEqual(
        Buffer.from(digest(secret)),
        Buffer.from(
          digest(typeof data.password === "string" ? data.password : ""),
        ),
      )
    )
      return error("Check account and password", 401);
    const key = randomUUID();
    db.prepare("DELETE FROM sessions WHERE expires<=? OR token=?").run(
      Date.now(),
      token,
    );
    db.prepare("INSERT INTO sessions VALUES (?,?,?,?)").run(
      digest(key),
      Date.now() + 28800000,
      name,
      createHmac("sha256", secret).update(digest(key)).digest("hex"),
    );
    return issue(reply({ ok: true }), "staff", key, 28800);
  }
  if (action === "logout") {
    db.prepare("DELETE FROM sessions WHERE token=?").run(token);
    return issue(reply({ ok: true }), "staff", "", 0);
  }
  if (action === "create") {
    if (staff) return error("Sign out before requesting a visit", 403);
    const { city, service } = data;
    const name = field("name"),
      phone = field("phone").replace(/[\s-]/g, "").replace(/^\+91/, ""),
      address = field("address");
    if (
      !cities.includes(city) ||
      typeof service !== "string" ||
      !Object.hasOwn(services, service)
    )
      return error("Select a supported city and service");
    if (!validSlot(date, time))
      return error("Choose a future time within 30 days");
    if (
      name.length < 2 ||
      name.length > 80 ||
      !/[\p{L}]/u.test(name) ||
      !/^[6-9]\d{9}$/.test(phone) ||
      address.length < 8 ||
      address.length > 300
    )
      return error("Check name, mobile number and full street address");
    if (limited(db, "phone:" + phone, 6) || limited(db, "requests", 200))
      return error("Too many requests. Try again in ten minutes", 429);
    const key = randomUUID();
    const browser =
      guest && db.prepare("SELECT 1 FROM jobs WHERE owner=? LIMIT 1").get(owner)
        ? guest
        : randomUUID();
    db.prepare(
      "INSERT INTO jobs(id,owner,city,service,name,phone,address,date,time,created) VALUES (?,?,?,?,?,?,?,?,?,?)",
    ).run(
      key,
      digest(browser),
      city,
      service,
      name,
      phone,
      address,
      date,
      time,
      Date.now(),
    );
    return issue(reply({ id: key }, 201), "guest", browser, 15552000);
  }
  if (typeof id !== "string") return error("Missing reference");
  const job = db.prepare("SELECT * FROM jobs WHERE id=?").get(id);
  if (
    !job ||
    (!staff && job.owner !== owner) ||
    (tech &&
      (job.technician !== tech ||
        !["Confirmed", "In progress"].includes(job.status)))
  )
    return error("Visit unavailable", 404);
  if (data.revision !== job.revision || data.status !== job.status)
    return stale();
  const pending = ["Requested", "Confirmed"].includes(job.status);
  let changes;
  if (action === "advance" && staff && nextStatus[job.status]) {
    if (job.status === "Confirmed") {
      if (!visitStarted(job))
        return error("The scheduled start time has not arrived.");
      if (
        db
          .prepare(
            "SELECT 1 FROM jobs WHERE technician=? COLLATE NOCASE AND status='In progress'",
          )
          .get(job.technician)
      )
        return error("Technician already has a visit in progress.", 409);
    }
    changes = { status: nextStatus[job.status] };
    if (job.status === "Requested") {
      const technician = field("technician").replace(/\s+/g, " ");
      const allowed = Object.keys(roster());
      if (
        tech ||
        technician.length < 2 ||
        technician.length > 80 ||
        !/[\p{L}]/u.test(technician) ||
        (allowed.length && !allowed.includes(technician))
      )
        return error("Choose a valid technician");
      if (!/^\d{1,7}$/.test(field("price")) || Number(field("price")) > 1000000)
        return error("Enter the agreed price in whole rupees");
      if (!validSlot(job.date, job.time))
        return error("Reschedule this expired request first");
      Object.assign(changes, { technician, price: Number(data.price) });
    }
  } else if (action === "cancel" && pending && !tech)
    changes = { status: "Cancelled" };
  else if (action === "reschedule" && pending && !tech) {
    if (!validSlot(date, time) || (date === job.date && time === job.time))
      return error("Choose a different future slot");
    changes = { date, time, status: "Requested", technician: "", price: null };
  } else if (
    action === "rate" &&
    !staff &&
    job.status === "Completed" &&
    !job.rating &&
    Number.isInteger(data.rating) &&
    data.rating >= 1 &&
    data.rating <= 5
  )
    changes = { rating: data.rating };
  else return error("Action unavailable. Refresh or sign in again.", 403);
  return updateJob(db, job, user || "customer", changes)
    ? reply({ ok: true })
    : stale();
}
