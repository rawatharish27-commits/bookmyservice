import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { isIPv4 } from "node:net";
import { fileURLToPath } from "node:url";
import {
  available,
  dockerProblem,
  findDocker,
  healthy,
  npmCommand,
  prepare,
  probe,
  run,
  startDB,
  stopDB,
  windows,
} from "./runtime.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const args = new Set(process.argv.slice(2));
const docker = findDocker();
function open(url) {
  console.log("Ready: " + url);
  if (args.has("--no-browser") || process.env.CI || args.has("--smoke")) return;
  const [bin, ...flags] = windows
    ? ["cmd.exe", "/d", "/c", "start", "", url]
    : [process.platform === "darwin" ? "open" : "xdg-open", url];
  spawn(bin, flags, { stdio: "ignore", detached: true })
    .on("error", () => console.log("Open the address above in your browser."))
    .unref();
}
async function createConfig(mode) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const email = (await rl.question("Owner email: ")).trim();
    const phone = (await rl.question("Owner mobile (10 digits): ")).trim();
    if (
      !/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email) ||
      !/^[6-9]\d{9}$/.test(phone)
    )
      throw Error(
        "Enter a valid email and Indian mobile number. Run the launcher again.",
      );
    const password = randomBytes(12).toString("hex");
    writeFileSync(
      ".env",
      [
        "BMS_MODE=" + mode,
        "ADMIN_EMAIL=" + email,
        "ADMIN_PHONE=" + phone,
        "ADMIN_PASSWORD=" + password,
        "POSTGRES_PASSWORD=" + randomBytes(24).toString("hex"),
        "COOKIE_SECURE=false",
        "BIND_ADDRESS=127.0.0.1",
        "",
      ].join("\n"),
      { flag: "wx", mode: 0o600 },
    );
    console.log(
      "First login password (also in .env). Change it from Account after signing in.\n" +
        password,
    );
  } finally {
    rl.close();
  }
}
async function main() {
  const version = Number(process.versions.node.split(".")[0]);
  if (![24, 26].includes(version))
    throw Error(
      "Install Node.js 24 LTS or 26 with npm. Found " + process.version,
    );
  for (const flag of args)
    if (
      ![
        "--local",
        "--docker",
        "--doctor",
        "--stop",
        "--no-browser",
        "--smoke",
      ].includes(flag)
    )
      throw Error("Unknown option " + flag + ". See README.");
  if (args.has("--local") && args.has("--docker"))
    throw Error("Select one database mode.");
  if (args.has("--stop")) {
    stopDB();
    console.log("Local PostgreSQL stopped.");
    return;
  }
  if (args.has("--doctor")) {
    const issue = dockerProblem(docker);
    console.log(
      "Node " + process.version + " · " + process.platform + "/" + process.arch,
    );
    console.log(
      "npm: " +
        (probe(...npmCommand(["--version"])).stdout?.trim() || "missing"),
    );
    console.log("Docker (optional): " + (issue || "ready"));
    console.log(".env: " + (existsSync(".env") ? "present" : "first run"));
    console.log(
      "Local database: " +
        (existsSync(".bms-local/postgres/PG_VERSION")
          ? "present"
          : "not created"),
    );
    return;
  }
  const hasConfig = existsSync(".env");
  if (hasConfig) process.loadEnvFile(".env");
  const env = process.env;
  const external = !!env.DATABASE_URL;
  const mode = args.has("--docker")
    ? "docker"
    : args.has("--local")
      ? "local"
      : env.BMS_MODE || "local";
  if (!["local", "docker", "external"].includes(mode))
    throw Error("Invalid BMS_MODE. Choose local, docker or external.");
  if (mode === "external" && !external)
    throw Error("Set DATABASE_URL for external PostgreSQL.");
  if (mode === "local" && external)
    throw Error(
      "DATABASE_URL is configured. Remove it to use portable PostgreSQL or explicitly set BMS_MODE=external for migrations on a dedicated test database.",
    );
  if (mode === "docker") {
    const issue = dockerProblem(docker);
    if (issue) throw Error(issue);
  } else if (probe(...npmCommand(["--version"])).status !== 0)
    throw Error(
      "npm is missing. Reinstall Node.js with npm and reopen the terminal.",
    );
  if (mode === "docker" && args.has("--smoke"))
    throw Error("--smoke requires local or external mode.");
  if (!hasConfig) {
    if (existsSync(".bms-local/postgres/PG_VERSION"))
      throw Error(
        "Existing database detected. Restore the matching .env file first.",
      );
    await createConfig(mode);
    process.loadEnvFile(".env");
  }
  if (
    mode === "local" &&
    !existsSync(".bms-local/postgres/PG_VERSION") &&
    (!env.ADMIN_EMAIL?.includes("@") ||
      !/^[6-9]\d{9}$/.test(env.ADMIN_PHONE || "") ||
      !env.ADMIN_PASSWORD ||
      env.ADMIN_PASSWORD.length < 8 ||
      env.ADMIN_PASSWORD.length > 128)
  )
    throw Error(
      "First setup requires ADMIN_EMAIL, ADMIN_PHONE (10 digits) and ADMIN_PASSWORD (8–128 characters) in .env.",
    );
  const host = env.BIND_ADDRESS || "127.0.0.1",
    port = mode === "docker" ? 3000 : Number(env.PORT || 3000);
  if (!isIPv4(host))
    throw Error("BIND_ADDRESS must be an IPv4 address such as 127.0.0.1.");
  const url =
    "http://" + (host === "0.0.0.0" ? "127.0.0.1" : host) + ":" + port;
  if (env.COOKIE_SECURE === "true")
    throw Error(
      "This launcher serves local HTTP. Set COOKIE_SECURE=false for local testing. Use the cloud instructions for HTTPS.",
    );
  if (mode !== "external" && !env.POSTGRES_PASSWORD)
    throw Error(
      "Missing POSTGRES_PASSWORD in .env. Restore the original value for existing data.",
    );
  if (mode === "docker") {
    console.log(
      "Docker mode · Docker volumes and portable local data are separate.",
    );
    run(
      docker,
      ["compose", "up", "--build", "-d", "--wait", "--wait-timeout", "240"],
      "Docker Compose",
    );
    await healthy(url);
    open(url);
    return;
  }
  if (!(await available(host, port)))
    throw Error(
      "Web port " +
        port +
        " is busy. If this app is running, open " +
        url +
        ". Otherwise set PORT=3001 in .env.",
    );
  const dbPort = Number(env.LOCAL_DB_PORT || 55432);
  if (mode === "local") {
    if (
      !Number.isInteger(dbPort) ||
      dbPort < 1024 ||
      dbPort > 65535 ||
      port === dbPort
    )
      throw Error("LOCAL_DB_PORT must be 1024–65535 and different from PORT.");
    console.log(
      "Portable PostgreSQL mode · data in .bms-local/postgres. Existing Docker volumes are separate. Use --docker for a previous Docker installation.",
    );
    env.DATABASE_URL =
      "postgresql://postgres:" +
      encodeURIComponent(env.POSTGRES_PASSWORD) +
      "@127.0.0.1:" +
      dbPort +
      "/postgres";
  } else {
    if (!/^postgres(ql)?:\/\//.test(env.DATABASE_URL))
      throw Error("DATABASE_URL must use postgresql://");
    console.log(
      "Using configured PostgreSQL. Pending migrations will be applied.",
    );
  }
  env.DISPATCH_WORKER ??= "true";
  env.COOKIE_SECURE = "false";
  env.NEXT_TELEMETRY_DISABLED = "1";
  prepare(mode === "local");
  let started = false,
    child,
    closing = false;
  try {
    if (mode === "local") started = await startDB(dbPort);
    run(
      ...npmCommand(["run", "setup"]),
      "Database setup (check .env and database access)",
    );
    child = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        host,
        "-p",
        String(port),
      ],
      { stdio: "inherit" },
    );
    const quit = () => {
      closing = true;
      child.kill();
    };
    process.once("SIGINT", quit);
    process.once("SIGTERM", quit);
    const done = once(child, "exit");
    await healthy(url, child);
    open(url);
    if (args.has("--smoke")) {
      const result = await fetch(url + "/api/dashboard", {
        method: "POST",
        headers: { "X-BMS": "1", "Content-Type": "application/json" },
        body: "{}",
      });
      if (!result.ok || (await result.json()).locations.length < 5)
        throw Error("Dashboard smoke check failed.");
      console.log("Smoke passed: health, dashboard and service areas.");
      quit();
    } else console.log("Keep this window open. Press Ctrl+C to stop.");
    const [status] = await done;
    if (status && !closing) throw Error("Server stopped with code " + status);
  } finally {
    if (child && child.exitCode === null && !child.signalCode) child.kill();
    if (started) stopDB();
  }
}
main().catch((error) => {
  console.error("\nBookMyService: " + error.message);
  process.exitCode = 1;
});
