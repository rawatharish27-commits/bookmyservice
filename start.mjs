import { cpSync } from "node:fs";
import { resolve } from "node:path";

process.env.DB_FILE = resolve(process.env.DB_FILE || "requests.sqlite");
process.env.HOSTNAME = "0.0.0.0";
cpSync("public", ".next/standalone/public", { recursive: true });
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
await import("./.next/standalone/server.js");
