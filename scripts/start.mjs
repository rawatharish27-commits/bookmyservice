import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { execFileSync, spawn } from "node:child_process";
if (!existsSync(".env")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const email = (await rl.question("Owner email: ")).trim();
  const phone = (await rl.question("Owner mobile (10 digits): ")).trim();
  rl.close();
  if (!/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email) || !/^[6-9]\d{9}$/.test(phone))
    throw Error("Please enter a valid email and mobile");
  const password = randomBytes(12).toString("hex");
  writeFileSync(
    ".env",
    [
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
    "First login password (stored in .env). Change it in Account after signing in.\n" +
      password,
  );
}
execFileSync(
  "docker",
  ["compose", "up", "--build", "-d", "--wait", "--wait-timeout", "180"],
  { stdio: "inherit" },
);
const url = "http://localhost:3000";
console.log("Open " + url);
const [cmd, ...args] =
  process.platform === "win32"
    ? ["cmd", "/c", "start", "", url]
    : [process.platform === "darwin" ? "open" : "xdg-open", url];
spawn(cmd, args, { stdio: "ignore", detached: true })
  .on("error", () => {})
  .unref();
