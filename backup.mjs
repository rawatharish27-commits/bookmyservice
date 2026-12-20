import { DatabaseSync, backup } from "node:sqlite";
import { open, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

export async function snapshot(source, destination) {
  const db = new DatabaseSync(source, { readOnly: true });
  const output = resolve(
    destination,
    "visits-" + Date.now() + "-" + randomUUID() + ".sqlite",
  );
  const file = output + ".partial";
  try {
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_master WHERE type='table' AND name='jobs'",
        )
        .get()
    )
      throw Error("Unexpected database");
    await (await open(file, "wx", 0o600)).close();
    await backup(db, file);
    const copy = new DatabaseSync(file);
    try {
      copy.exec(
        "PRAGMA journal_mode=DELETE; DELETE FROM sessions; DELETE FROM limits;",
      );
      if (
        copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
        copy.prepare("PRAGMA foreign_key_check").get()
      )
        throw Error("Snapshot integrity check failed");
    } finally {
      copy.close();
    }
    await rename(file, output);
    return output;
  } finally {
    db.close();
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(
    await snapshot(
      process.env.DB_FILE || "requests.sqlite",
      process.argv[2] || ".",
    ),
  );
}
