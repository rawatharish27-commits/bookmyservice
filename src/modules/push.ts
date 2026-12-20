import { db } from "../lib/db";
import { check, Input, digest, text } from "./core";
import webpush from "web-push";
export function pushKey() {
  return process.env.DISPATCH_WORKER === "true" &&
    process.env.VAPID_PRIVATE_KEY &&
    process.env.VAPID_EMAIL
    ? process.env.VAPID_PUBLIC_KEY
    : "";
}
export async function device(d: Input, cookie: string) {
  const token = digest(cookie);
  if (d.action === "disablePush") {
    await db.pushDevice.deleteMany({ where: { token } });
    return { message: "Device alerts off" };
  }
  check(pushKey(), "Push not configured", 503);
  const endpoint = text(d.endpoint, 20, 2000);
  const url = new URL(endpoint);
  const host = url.hostname;
  check(
    url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
      ].includes(host),
    "Unsupported browser push service",
    400,
  );
  const auth = text(d.auth, 16, 80),
    p256dh = text(d.p256dh, 60, 150);
  check(
    Buffer.from(auth, "base64url").length === 16 &&
      Buffer.from(p256dh, "base64url").length === 65,
    "Invalid subscription",
    400,
  );
  await db.$transaction([
    db.pushDevice.deleteMany({ where: { OR: [{ token }, { endpoint }] } }),
    db.pushDevice.create({ data: { token, endpoint, auth, p256dh } }),
  ]);
  return { message: "Device alerts on" };
}
export async function deliver() {
  const key = pushKey();
  if (!key) return;
  const devices = await db.pushDevice.findMany({
    where: {
      session: { expires: { gt: new Date() }, user: { status: "ACTIVE" } },
    },
    include: { session: { select: { userId: true } } },
    take: 100,
    orderBy: { cursor: "asc" },
  });
  for (const device of devices) {
    const { endpoint, p256dh, auth, cursor, token } = device;
    const now = new Date();
    const unread = await db.notification.findFirst({
      where: {
        userId: device.session.userId,
        isRead: false,
        createdAt: { gt: cursor, lte: now },
      },
    });
    if (unread) {
      try {
        await webpush.sendNotification(
          { endpoint, keys: { auth, p256dh } },
          "You have a new BookMyService alert.",
          {
            timeout: 4000,
            TTL: 1800,
            vapidDetails: {
              subject: "mailto:" + process.env.VAPID_EMAIL,
              publicKey: key,
              privateKey: process.env.VAPID_PRIVATE_KEY!,
            },
          },
        );
      } catch (e) {
        if (
          [404, 410].includes((e as { statusCode: number }).statusCode) ||
          device.failures >= 4
        )
          await db.pushDevice.deleteMany({ where: { token } });
        else
          await db.pushDevice.updateMany({
            where: { token },
            data: { failures: { increment: 1 } },
          });
        continue;
      }
    }
    await db.pushDevice.updateMany({
      where: { token },
      data: { cursor: now, failures: 0 },
    });
  }
}
