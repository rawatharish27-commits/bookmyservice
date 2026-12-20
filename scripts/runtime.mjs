import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
  unlinkSync,
} from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

export const windows = process.platform === "win32";
export const state = ".bms-local";
const platform = (windows ? "windows" : process.platform) + "-" + process.arch;
const pgRoot = "scripts/local/node_modules/@embedded-postgres/" + platform;
const pgBin = (name) =>
  resolve(pgRoot, "native", "bin", name + (windows ? ".exe" : ""));
const data = resolve(state, "postgres");
const ctl = pgBin("pg_ctl");
export function probe(bin, args) {
  return spawnSync(bin, args, {
    encoding: "utf8",
    windowsHide: true,
    timeout: 12000,
  });
}
export function run(bin, args, label, opts = {}) {
  const result = spawnSync(bin, args, {
    stdio: "inherit",
    windowsHide: true,
    ...opts,
  });
  if (result.error || result.status !== 0)
    throw Error(
      label +
        " failed (" +
        (result.error?.code || result.signal || result.status) +
        "). See the first error above and README troubleshooting.",
    );
}
export function findDocker() {
  if (windows) {
    for (const base of [
      process.env.ProgramFiles,
      process.env.LOCALAPPDATA,
    ].filter(Boolean)) {
      const exe = join(
        base,
        "Docker",
        "Docker",
        "resources",
        "bin",
        "docker.exe",
      );
      if (existsSync(exe)) return exe;
    }
  }
  return "docker";
}
export function dockerProblem(bin) {
  if (probe(bin, ["--version"]).status !== 0)
    return "Docker CLI missing. Run START.bat --local for a separate local database, or install Docker Desktop and reopen your terminal.";
  const version = probe(bin, ["compose", "version", "--short"])
    .stdout?.trim()
    .replace(/^v/, "")
    .split(".")
    .map(Number);
  if (!version || !(version[0] > 2 || (version[0] === 2 && version[1] >= 20)))
    return "Docker Compose 2.20+ required. Update Docker Desktop.";
  if (
    probe(bin, ["info", "--format", "{{.OSType}}"]).stdout?.trim() !== "linux"
  )
    return "Start Docker Desktop in Linux containers mode and wait until the engine is ready.";
  return "";
}
export function npmCommand(args) {
  // Only constant arguments from this module are passed to cmd.
  return windows
    ? [process.env.ComSpec || "cmd.exe", ["/d", "/c", "npm.cmd", ...args]]
    : ["npm", args];
}
export async function available(host, port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Port must be a number from 1 to 65535.");
  return new Promise((done, fail) => {
    const server = createServer();
    server.once("error", (e) =>
      e.code === "EADDRINUSE"
        ? done(false)
        : fail(
            Error(
              "Cannot bind " +
                host +
                ":" +
                port +
                " (" +
                e.code +
                "). Check BIND_ADDRESS in .env.",
            ),
          ),
    );
    server.listen(port, host, () => server.close(() => done(true)));
  });
}
export async function healthy(url, child) {
  for (let n = 0; n < 90; n++) {
    if (child && (child.exitCode !== null || child.signalCode)) break;
    try {
      const r = await fetch(url + "/api/health", {
        signal: AbortSignal.timeout(1500),
      });
      if (r.ok && (await r.json()).ok) return;
    } catch {}
    await delay(1000);
  }
  throw Error(
    "Web server did not pass /api/health. See the startup logs above.",
  );
}
function fingerprint(paths) {
  const hash = createHash("sha256").update(
    [process.version, platform].join("|"),
  );
  for (const path of paths) {
    hash.update(path);
    hash.update(readFileSync(path));
  }
  return hash.digest("hex");
}
function cached(label, key, artifact, fn) {
  const file = join(state, label);
  if (
    [artifact].flat().every((file) => existsSync(file)) &&
    existsSync(file) &&
    readFileSync(file, "utf8") === key
  )
    return false;
  if (existsSync(file)) unlinkSync(file);
  console.log("Preparing " + label + " ...");
  fn();
  writeFileSync(file, key);
  return true;
}
export function prepare(portable) {
  mkdirSync(state, { recursive: true, mode: 0o700 });
  const lock = fingerprint(["package.json", "package-lock.json"]);
  const installed = cached(
    "dependencies",
    lock,
    [
      "node_modules/next/dist/bin/next",
      "node_modules/prisma/build/index.js",
      "node_modules/tsx/dist/cli.mjs",
    ],
    () => {
      run(
        ...npmCommand([
          "ci",
          "--include=dev",
          "--include=optional",
          "--no-fund",
          "--no-audit",
        ]),
        "npm ci",
      );
    },
  );
  if (portable) {
    const meta = JSON.parse(readFileSync("scripts/local/package.json", "utf8"));
    if (!meta.optionalDependencies["@embedded-postgres/" + platform])
      throw Error(
        "Local PostgreSQL unavailable on " +
          platform +
          ". Use Docker or configure DATABASE_URL.",
      );
    cached(
      "postgres-binaries",
      fingerprint(["scripts/local/package-lock.json"]),
      ctl,
      () => {
        run(
          ...npmCommand([
            "ci",
            "--ignore-scripts",
            "--include=optional",
            "--no-fund",
            "--no-audit",
          ]),
          "PostgreSQL download",
          { cwd: resolve("scripts/local") },
        );
        if (!existsSync(ctl))
          throw Error(
            "PostgreSQL download missing. Check npm registry/network and antivirus settings, then retry.",
          );
        run(
          process.execPath,
          [join(pgRoot, "scripts/hydrate-symlinks.js")],
          "PostgreSQL libraries",
        );
      },
    );
  }
  const files = [
    "package-lock.json",
    "prisma/schema.prisma",
    "tsconfig.json",
    "next.config.ts",
  ];
  for (const f of readdirSync("src", { recursive: true, withFileTypes: true }))
    if (f.isFile()) files.push(join(f.parentPath, f.name));
  const key = fingerprint(files.sort());
  if (installed && existsSync(join(state, "build")))
    unlinkSync(join(state, "build"));
  cached(
    "build",
    key,
    [".next/BUILD_ID", "node_modules/.prisma/client/index.js"],
    () => {
      run(...npmCommand(["run", "build"]), "Production build");
    },
  );
}
export function stopDB() {
  if (!existsSync(join(data, "postmaster.pid"))) return;
  if (!existsSync(ctl))
    throw Error(
      "Missing pg_ctl. Restore the PostgreSQL 16 binaries before stopping the database.",
    );
  if (probe(ctl, ["status", "-D", data]).status === 0)
    run(ctl, ["stop", "-D", data, "-m", "fast", "-w"], "PostgreSQL stop");
}
export async function startDB(port) {
  const password = process.env.POSTGRES_PASSWORD;
  if (!password || /[\r\n]/.test(password))
    throw Error(
      "Set POSTGRES_PASSWORD in .env. Keep the original value for an existing database.",
    );
  if (!existsSync(join(data, "PG_VERSION"))) {
    if (existsSync(data) && readdirSync(data).length)
      throw Error(
        "Incomplete data directory. Preserve .bms-local/postgres and see README before retrying.",
      );
    const pw = resolve(state, "init-" + randomBytes(12).toString("hex"));
    writeFileSync(pw, password + "\n", { mode: 0o600, flag: "wx" });
    try {
      run(
        pgBin("initdb"),
        [
          "-D",
          data,
          "-U",
          "postgres",
          "--auth=scram-sha-256",
          "--pwfile=" + pw,
          "--encoding=UTF8",
          "--locale=C",
        ],
        "Database initialization",
      );
    } finally {
      unlinkSync(pw);
    }
  }
  if (readFileSync(join(data, "PG_VERSION"), "utf8").trim() !== "16")
    throw Error(
      "Expected PostgreSQL 16. Restore the matching installation or migrate your data.",
    );
  const alive = probe(ctl, ["status", "-D", data]).status === 0;
  if (alive) {
    const actual = Number(
      readFileSync(join(data, "postmaster.pid"), "utf8").split("\n")[3],
    );
    if (actual !== port)
      throw Error(
        "Existing database is on a different port. Use --stop before changing LOCAL_DB_PORT.",
      );
  } else {
    if (!(await available("127.0.0.1", port)))
      throw Error(
        "Database port " +
          port +
          " is busy. Set LOCAL_DB_PORT to a free port in .env.",
      );
    const params =
      "-h 127.0.0.1 -p " +
      port +
      (windows ? "" : " -c unix_socket_directories=''");
    run(
      ctl,
      [
        "start",
        "-D",
        data,
        "-l",
        resolve(state, "postgres.log"),
        "-o",
        params,
        "-w",
        "-t",
        "60",
      ],
      "PostgreSQL start (see .bms-local/postgres.log)",
    );
  }
  return !alive;
}
