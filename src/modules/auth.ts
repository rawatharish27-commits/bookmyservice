import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { TOTP, Secret } from "otpauth";
import { db } from "../lib/db";
import { cities, state } from "../lib/catalog";
import { hashPassword, verifyPassword } from "../lib/password";
import {
  Input,
  Actor,
  check,
  digest,
  text,
  throttle,
  policies,
  admin,
} from "./core";
const password = (s: string) => z.string().min(8).max(128).parse(s);
export const loginActions = [
  "register",
  "login",
  "forgot",
  "reset",
  "verifyEmail",
  "sendVerification",
  "password",
  "logout",
  "logoutAll",
];
export async function auth(d: Input, u: Actor | null, token: string) {
  const key = (d.login || "").trim().toLowerCase();
  if (d.action === "logout" || d.action === "logoutAll") {
    await db.session.deleteMany({
      where:
        d.action === "logoutAll" && u
          ? { userId: u.id }
          : { token: digest(token) },
    });
    return { token: "", age: 0 };
  }
  if (d.action === "forgot" || d.action === "sendVerification") {
    if (d.action === "sendVerification")
      check(u?.email, "Add an email first", 400);
    await throttle("mail:" + (u?.id || key), 3);
    check(
      process.env.SMTP_URL && process.env.MAIL_FROM,
      "Email service is not configured. Contact support.",
      503,
    );
    const user = await db.user.findFirst({
      where:
        d.action === "forgot"
          ? { email: key, emailVerified: true, status: "ACTIVE" }
          : { id: u!.id },
    });
    if (user?.email) {
      const code = randomBytes(16).toString("hex"),
        expiresAt = new Date(Date.now() + 900000);
      if (d.action === "forgot")
        await db.passwordReset.create({
          data: { email: user.email, token: digest(code), expiresAt },
        });
      else
        await db.user.update({
          where: { id: user.id },
          data: {
            verificationCode: digest(code),
            verificationUntil: expiresAt,
          },
        });
      const mail = await import("nodemailer");
      await mail.createTransport(process.env.SMTP_URL).sendMail({
        from: process.env.MAIL_FROM,
        to: user.email,
        subject: "BookMyService · " + d.action,
        text:
          "Your private " +
          d.action +
          " code is " +
          code +
          ". Expires in 15 minutes.",
      });
    }
    return { message: "If eligible, a code was sent. Check your inbox." };
  }
  if (d.action === "verifyEmail") {
    check(u);
    const update = await db.user.updateMany({
      where: {
        id: u.id,
        verificationCode: digest(text(d.code)),
        verificationUntil: { gt: new Date() },
      },
      data: { emailVerified: true, verificationCode: null },
    });
    check(update.count, "Invalid or expired code", 400);
    return {};
  }
  if (["password", "reset"].includes(d.action)) {
    await throttle("reset:" + (u?.id || key));
    const user = await db.user.findFirst({
      where:
        d.action === "password"
          ? { id: u?.id || "-" }
          : { email: key, emailVerified: true },
    });
    check(user, "Invalid credentials", 401);
    if (d.action === "password")
      check(
        await verifyPassword(
          z.string().min(1).max(128).parse(d.old),
          user.passwordHash,
        ),
        "Incorrect current password",
        401,
      );
    const passwordHash = await hashPassword(password(d.password));
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      if (d.action === "reset")
        check(
          (
            await tx.passwordReset.updateMany({
              where: {
                email: key,
                used: false,
                token: digest(text(d.code)),
                expiresAt: { gt: new Date() },
              },
              data: { used: true },
            })
          ).count,
          "Invalid or expired code",
          400,
        );
      if (user.email)
        await tx.passwordReset.deleteMany({ where: { email: user.email } });
      await tx.session.deleteMany({ where: { userId: user.id } });
    });
    return { token: "", age: 0, message: "Password updated. Sign in again." };
  }
  let id: string;
  if (d.action === "register") {
    const phone = z
      .string()
      .regex(/^[6-9]\d{9}$/)
      .parse(d.phone);
    await throttle("register:" + phone, 5);
    const email = d.email
      ? z.email().parse(d.email.trim().toLowerCase())
      : null;
    check(
      cities.includes(d.city) &&
        d.agree === "on" &&
        d.version === (await policies()).version,
      "Read and accept the current policies",
      400,
    );
    const passwordHash = await hashPassword(password(d.password));
    check(d.password === d.confirm, "Passwords do not match", 400);
    const user = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          starter: true,
          phone,
          email,
          passwordHash,
          name: text(d.name, 2, 70),
          city: d.city,
          state: state(d.city),
          country: "India",
          status: "ACTIVE",
          role: {
            connect: { name: d.partner === "on" ? "PROVIDER" : "CLIENT" },
          },
          consents: { create: { digest: d.version } },
        },
      });
      if (d.ref && (await tx.user.findUnique({ where: { id: d.ref } })))
        await tx.referral.create({
          data: {
            referrerId: d.ref,
            referredUserId: created.id,
            referralCode: randomUUID(),
            status: "REGISTERED",
            commissionRate: 0,
          },
        });
      return created;
    });
    id = user.id;
  } else {
    await throttle("login:" + text(key, 1, 255));
    const user = await db.user.findFirst({
      where: { OR: [{ email: key }, { phone: key }] },
      include: { role: true },
    });
    check(
      user &&
        user.status === "ACTIVE" &&
        !user.deletedAt &&
        (await verifyPassword(password(d.password), user.passwordHash)),
      "Check your login, password or account status.",
      401,
    );
    if (admin(user.role.name) && process.env.ADMIN_TOTP_SECRET) {
      const totp = new TOTP({
        secret: Secret.fromBase32(process.env.ADMIN_TOTP_SECRET),
      });
      check(
        totp.validate({ token: d.otp || "", window: 1 }) !== null,
        "Enter a valid authenticator code",
        401,
      );
    }
    id = user.id;
  }
  const age = d.remember === "on" ? 2592000 : 28800;
  const next = randomBytes(32).toString("hex");
  await db.$transaction([
    db.session.deleteMany({
      where: {
        OR: [{ expires: { lt: new Date() } }, { token: digest(token) }],
      },
    }),
    db.session.create({
      data: {
        userId: id,
        token: digest(next),
        expires: new Date(Date.now() + age * 1000),
      },
    }),
    db.user.update({ where: { id }, data: { lastLoginAt: new Date() } }),
  ]);
  return { token: next, age };
}
