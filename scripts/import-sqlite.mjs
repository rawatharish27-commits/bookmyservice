// Offline, one-time migration from the original Prisma SQLite layout.
// Run after migrate deploy and before seeding a NEW staging database.
import { PrismaClient, Prisma } from "@prisma/client";
import { DatabaseSync } from "node:sqlite";
const source = process.argv[2];
if (!source || !process.env.DATABASE_URL)
  throw Error(
    "Specify the read-only SQLite file and a fresh PostgreSQL DATABASE_URL.",
  );
const sql = new DatabaseSync(source, { readOnly: true });
const pg = new PrismaClient();
const models = Prisma.dmmf.datamodel.models;
const excluded = new Set([
  "PasswordReset",
  "VisitorSession",
  "sqlite_sequence",
  "_prisma_migrations",
]);
const tables = sql
  .prepare("SELECT name FROM sqlite_master WHERE type='table'")
  .all()
  .map((r) => r.name)
  .filter((n) => !excluded.has(n));
if (
  !["User", "Role", "Booking", "Service"].every((n) => tables.includes(n)) ||
  tables.some((t) => !models.some((m) => m.name === t))
)
  throw Error("Unexpected source layout");
const ordered = [];
function visit(name) {
  if (ordered.includes(name) || !tables.includes(name)) return;
  const model = models.find((m) => m.name === name);
  for (const field of model.fields)
    if (
      field.kind === "object" &&
      field.type !== name &&
      field.relationFromFields?.length
    )
      visit(field.type);
  ordered.push(name);
}
tables.forEach(visit);
function record(model, row) {
  const values = {};
  for (const [key, value] of Object.entries(row)) {
    const f = model.fields.find((f) => f.name === key && f.kind === "scalar");
    if (!f) throw Error("Unmapped column " + model.name + "." + key);
    values[key] =
      value === null
        ? null
        : f.type === "DateTime"
          ? new Date(value)
          : f.type === "Boolean"
            ? Boolean(value)
            : value;
  }
  if (model.name === "User" && values.email)
    values.email = values.email.trim().toLowerCase();
  if (model.name === "Service") {
    values.pricePaise = Math.round(values.basePrice * 100);
    values.isActive = false;
  }
  if (model.name === "Booking") {
    values.agreedPaise = Math.round(values.finalPrice * 100);
    values.otpCode = null;
  }
  return values;
}
try {
  if (
    sql.prepare("pragma integrity_check").get().integrity_check !== "ok" ||
    sql.prepare("pragma foreign_key_check").get()
  )
    throw Error("Fix SQLite integrity errors first.");
  await pg.$transaction(
    async (tx) => {
      for (const m of models) {
        const table = m.name[0].toLowerCase() + m.name.slice(1);
        if (await tx[table].count())
          throw Error("Target must be empty before import.");
      }
      for (const name of ordered) {
        const m = models.find((m) => m.name === name);
        const table = name[0].toLowerCase() + name.slice(1);
        const rows = sql.prepare('SELECT * FROM "' + name + '"').all();
        if (!rows.length) continue;
        for (let i = 0; i < rows.length; i += 200)
          await tx[table].createMany({
            data: rows.slice(i, i + 200).map((r) => record(m, r)),
          });
        if ((await tx[table].count()) !== rows.length)
          throw Error("Record count mismatch: " + name);
        if (m.fields.some((f) => f.name === "id" && f.type === "Int")) {
          const next = 1 + rows.reduce((v, r) => Math.max(v, r.id), 0);
          await tx.$executeRawUnsafe(
            'ALTER SEQUENCE "' + name + '_id_seq" RESTART WITH ' + next,
          );
        }
        console.log(name, rows.length);
      }
    },
    { timeout: 300000 },
  );
  console.log(
    "Import completed. Verify the data, run npm run setup, then review listings before activation.",
  );
} finally {
  sql.close();
  await pg.$disconnect();
}
