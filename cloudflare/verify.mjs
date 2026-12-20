const host = process.argv[2];
if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host || ""))
  throw Error("Use npm run verify -- app.example.in");
const origin = "https://" + host;
async function check(path, options = {}) {
  const r = await fetch(origin + path, {
    redirect: "error",
    signal: AbortSignal.timeout(45000),
    ...options,
  });
  if (!r.ok) throw Error(path + " HTTP " + r.status);
  console.log(path, r.status);
  return r;
}
if (!(await (await check("/api/health")).json()).ok)
  throw Error("Database unavailable");
for (const path of [
  "/",
  "/business",
  "/manifest.json",
  "/icon-512.png",
  "/sw.js",
])
  await check(path);
const r = await check("/api/dashboard", {
  method: "POST",
  headers: { "X-BMS": "1", "Content-Type": "application/json" },
  body: JSON.stringify({ view: "Explore", city: "Palwal" }),
});
const data = await r.json();
if (
  data.user ||
  data.consoleData ||
  data.locations?.length < 5 ||
  !r.headers.get("cache-control")?.includes("no-store")
)
  throw Error("Verify cache and guest response");
for (const path of [
  "/.well-known/assetlinks.json",
  "/.well-known/apple-app-site-association",
]) {
  const result = await (await check(path)).json();
  if (!(result.applinks?.details || result).length)
    console.warn(path, "store association not configured");
}
console.log("Public HTTPS and anonymous dashboard checks passed");
