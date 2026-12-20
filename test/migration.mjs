import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database, digest } from "../app/database.mjs";

test("upgrade preserves guest history and revokes old staff sessions", async (t) => {
  const path = await mkdtemp(join(tmpdir(), "upgrade-"));
  t.after(() => rm(path, { recursive: true, force: true }));
  process.env.DB_FILE = join(path, "upgrade.sqlite");
  const old = new DatabaseSync(process.env.DB_FILE);
  old.exec(`CREATE TABLE jobs(id TEXT PRIMARY KEY,owner TEXT,city TEXT,service TEXT,name TEXT,phone TEXT,address TEXT,date TEXT,time TEXT,status TEXT,technician TEXT,created INTEGER);
 INSERT INTO jobs VALUES('a','browser','Palwal','plumber','Test','9000000000','Main road','2025-05-01','09:00','Completed','Test One',1);
 CREATE TABLE sessions(token TEXT PRIMARY KEY,expires INTEGER);
 INSERT INTO sessions VALUES('old',9999999999999);`);
  old.close();
  const db = database();
  assert.equal(
    db.prepare("SELECT owner FROM jobs").get().owner,
    digest("browser"),
  );
  assert.equal(
    db.prepare("SELECT status FROM events").get().status,
    "Completed",
  );
  assert.equal(db.prepare("SELECT * FROM sessions").get(), undefined);
  assert.equal(db.prepare("PRAGMA user_version").get().user_version, 1);
  db.close();
});
