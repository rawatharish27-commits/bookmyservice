import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
let connection;
export function database() {
  if (connection) return connection;
  const db = new DatabaseSync(process.env.DB_FILE || "./requests.sqlite");
  try {
    db.exec(
      "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE",
    );
    const version = db.prepare("PRAGMA user_version").get().user_version;
    if (version > 1) throw Error("Database requires a newer release");
    if (version === 0) {
      if (
        db
          .prepare(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='Booking'",
          )
          .get()
      )
        throw Error(
          "Legacy database detected. Use a separate booking database.",
        );
      db.exec(`
        CREATE TABLE IF NOT EXISTS jobs (
          id TEXT PRIMARY KEY, owner TEXT NOT NULL, city TEXT NOT NULL, service TEXT NOT NULL,
          name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, date TEXT NOT NULL,
          time TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Requested', technician TEXT DEFAULT '',
          created INTEGER NOT NULL);
        ALTER TABLE jobs ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE jobs ADD COLUMN price INTEGER CHECK(price BETWEEN 0 AND 1000000);
        ALTER TABLE jobs ADD COLUMN rating INTEGER CHECK(rating BETWEEN 1 AND 5);
        CREATE INDEX IF NOT EXISTS history ON jobs(owner,created);
        CREATE INDEX queue ON jobs(city,status,created);
        CREATE INDEX recent ON jobs(created);
        CREATE UNIQUE INDEX IF NOT EXISTS slot ON jobs(technician COLLATE NOCASE,date,time)
          WHERE status IN ('Confirmed','In progress');
        CREATE UNIQUE INDEX IF NOT EXISTS duplicate ON jobs(phone,service,date,time)
          WHERE status IN ('Requested','Confirmed','In progress');
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER);
        DELETE FROM sessions;
        ALTER TABLE sessions ADD COLUMN account TEXT;
        ALTER TABLE sessions ADD COLUMN binding TEXT;
        CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY, hits INTEGER, expires INTEGER);
        DELETE FROM limits;
        CREATE TABLE events(job TEXT REFERENCES jobs(id) ON DELETE CASCADE, revision INTEGER,
          actor TEXT NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(job,revision));
        INSERT INTO events SELECT id,0,'initial',status,created FROM jobs;
        CREATE TRIGGER record_job AFTER INSERT ON jobs BEGIN
          INSERT INTO events VALUES(new.id,0,'customer',new.status,new.created);
        END;
        PRAGMA user_version=1;`);
      for (const { owner } of db
        .prepare("SELECT DISTINCT owner FROM jobs")
        .all())
        db.prepare("UPDATE jobs SET owner=? WHERE owner=?").run(
          digest(owner),
          owner,
        );
    }
    db.exec("COMMIT");
    connection = db;
    return db;
  } catch (e) {
    db.close();
    throw e;
  }
}

export function updateJob(db, job, actor, changes) {
  // Only fixed, internal column names are accepted from the route.
  const fields = Object.keys(changes)
    .map((k) => k + "=?")
    .join(",");
  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db
      .prepare(
        "UPDATE jobs SET " +
          fields +
          ",revision=revision+1 WHERE id=? AND revision=? RETURNING revision,status",
      )
      .get(...Object.values(changes), job.id, job.revision);
    if (row)
      db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
        job.id,
        row.revision,
        actor,
        row.status,
        Date.now(),
      );
    db.exec("COMMIT");
    return !!row;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
