import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { db } from "../lib/db";
import { z } from "zod";
export type Tx = Prisma.TransactionClient;
export type Input = Record<string, string>;
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function check(
  condition: unknown,
  message = "Access denied",
  status = 403,
): asserts condition {
  if (!condition) throw new Problem(message, status);
}
export const text = (s: string, min = 1, max = 200) =>
  z.string().trim().min(min).max(max).parse(s);
export const amount = (v: string) =>
  z.coerce.number().int().min(1).max(1000000).parse(v) * 100;
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const admin = (role: string) => ["ADMIN", "SUPER_ADMIN"].includes(role);
export const notify = (
  tx: Tx,
  userId: string,
  title: string,
  message: string,
) =>
  tx.notification.create({ data: { userId, title, message, type: "UPDATE" } });
export async function notifyTeam(tx: Tx, title: string, message: string) {
  const users = await tx.user.findMany({
    where: {
      role: { name: { in: ["ADMIN", "SUPER_ADMIN"] } },
      status: "ACTIVE",
    },
    select: { id: true },
  });
  if (users.length)
    await tx.notification.createMany({
      data: users.map((u) => ({ userId: u.id, title, message, type: "ADMIN" })),
    });
}
export async function policies() {
  const pages = await db.legalPage.findMany({ orderBy: { id: "asc" } });
  return { pages, version: digest(JSON.stringify(pages)) };
}
export async function session(token: string) {
  const current = await db.session.findUnique({
    where: { token: digest(token) },
    include: {
      user: {
        include: {
          role: true,
          providerKyc: {
            select: { verificationStatus: true, rejectionReason: true },
          },
        },
      },
    },
  });
  if (
    !current ||
    current.expires <= new Date() ||
    current.user.status !== "ACTIVE" ||
    current.user.deletedAt
  )
    return null;
  const u = current.user;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    city: u.city,
    role: u.role.name,
    approved: u.providerKyc[0]?.verificationStatus === "APPROVED",
    kyc: u.providerKyc[0],
    online: u.online,
    bio: u.bio,
    experience: u.experience,
    off: u.unavailableDates,
    verified: u.emailVerified,
  };
}
export type Actor = NonNullable<Awaited<ReturnType<typeof session>>>;
export async function throttle(key: string, max = 12) {
  const now = new Date();
  await db.throttle.deleteMany({ where: { until: { lt: now } } });
  const row = await db.throttle.upsert({
    where: { id: digest(key) },
    create: { id: digest(key), until: new Date(+now + 600000) },
    update: { attempts: { increment: 1 } },
  });
  check(
    row.attempts <= max,
    "Too many attempts. Please try again in ten minutes.",
    429,
  );
}
