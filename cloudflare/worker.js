import { Container, getContainer } from "@cloudflare/containers";
const keys =
  "DATABASE_URL ADMIN_EMAIL ADMIN_PHONE ADMIN_PASSWORD SUPPORT_EMAIL PLATFORM_UPI RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET ADSENSE_CLIENT ADSENSE_SLOT ADMOB_PUBLISHER ADMIN_TOTP_SECRET PLAY_SHA256 APPLE_TEAM_ID APP_STORE_ID PLAY_LIVE SMTP_URL MAIL_FROM VAPID_EMAIL VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY".split(
    " ",
  );
export class Marketplace extends Container {
  defaultPort = 3000;
  sleepAfter = "15m";
  enableInternet = true;
  envVars = {
    ...Object.fromEntries(
      keys.filter((k) => this.env[k]).map((k) => [k, this.env[k]]),
    ),
    PORT: "3000",
    DISPATCH_WORKER: "true",
    COOKIE_SECURE: "true",
  };
}
const ready = (env) => keys.slice(0, 5).every((k) => env[k]);
export default {
  async fetch(request, env) {
    if (!ready(env))
      return new Response("Configuration incomplete", { status: 503 });
    const response = await getContainer(env.APP, "web").fetch(request);
    const headers = new Headers(response.headers);
    if (!new URL(request.url).pathname.startsWith("/_next/static/"))
      headers.set("Cache-Control", "private, no-store");
    return new Response(response.body, { status: response.status, headers });
  },
  async scheduled(_, env) {
    if (ready(env)) {
      const r = await getContainer(env.APP, "web").fetch(
        new Request("https://check.internal/api/health"),
      );
      await r.text();
      if (!r.ok) throw Error("App health check failed");
    }
  },
};
