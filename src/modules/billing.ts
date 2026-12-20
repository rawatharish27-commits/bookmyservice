import {
  Actor,
  Input,
  Tx,
  admin,
  check,
  notify,
  notifyTeam,
  text,
} from "./core";
import { subscription, fee, month, rupees } from "../lib/catalog";
import { db } from "../lib/db";
import { Booking } from "@prisma/client";
export async function lock(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${id} FOR NO KEY UPDATE`;
}
export async function accrue(tx: Tx, b: Booking, date: Date) {
  const period = month(date);
  const key = { providerId: b.providerId, month: period };
  await lock(tx, b.providerId);
  const { starter } = await tx.user.findUniqueOrThrow({
    where: { id: b.providerId },
    select: { starter: true },
  });
  const paid = await activePlan(tx, b.providerId, date);
  const previous = await tx.providerCharge.aggregate({
    where: key,
    _sum: { paise: true },
  });
  const total = previous._sum.paise || 0;
  const past = starter
    ? await tx.providerCharge.findMany({
        where: { providerId: b.providerId },
        distinct: ["clientId"],
        select: { clientId: true },
        take: 5,
      })
    : [];
  const free =
    starter && past.length < 5 && !past.some((c) => c.clientId === b.clientId);
  const paise =
    paid || free
      ? 0
      : Math.max(0, Math.min(1000, (starter ? 19900 : fee(15)) - total));
  const result = await tx.providerCharge.createMany({
    data: [{ ...key, clientId: b.clientId, bookingId: b.id, paise }],
    skipDuplicates: true,
  });
  if (result.count && paise)
    await notify(
      tx,
      b.providerId,
      "Platform fee · " + period,
      rupees(paise) +
        " added for a distinct customer. Month total " +
        rupees(total + paise),
    );
}
export async function settlement(d: Input, u: Actor) {
  return db.$transaction(async (tx) => {
    if (d.action === "settle") {
      check(/^\d{4}-\d{2}$/.test(d.month), "Select a month", 400);
      await lock(tx, u.id);
      const where = { providerId: u.id, month: d.month };
      const charges = await tx.providerCharge.aggregate({
        where,
        _sum: { paise: true },
      });
      const paid = await tx.settlement.aggregate({
        where: { ...where, status: { in: ["CONFIRMED", "SUBMITTED"] } },
        _sum: { paise: true },
      });
      const paise = (charges._sum.paise || 0) - (paid._sum.paise || 0);
      check(
        paise > 0 && paise === Number(d.paise),
        "Balance changed or under review. Refresh.",
        409,
      );
      const reference = text(d.reference, 6, 60).toUpperCase();
      check(/^[A-Z0-9-]+$/.test(reference), "Invalid transfer reference", 400);
      await uniqueRef(tx, reference);
      await tx.settlement.create({ data: { ...where, reference, paise } });
      await notifyTeam(
        tx,
        "Verify transfer",
        u.name + " · " + rupees(paise) + " · " + reference,
      );
    } else {
      check(admin(u.role));
      const row = await tx.settlement.findUniqueOrThrow({
        where: { id: text(d.id) },
      });
      check(row.providerId !== u.id);
      const status = d.action === "approveTransfer" ? "CONFIRMED" : "REJECTED";
      check(
        (
          await tx.settlement.updateMany({
            where: { id: row.id, status: "SUBMITTED" },
            data: { status, verifiedBy: u.id, verifiedAt: new Date() },
          })
        ).count,
        "Transfer already reviewed",
        409,
      );
      await tx.adminLog.create({
        data: {
          adminId: u.id,
          action: status,
          targetType: "Settlement",
          targetId: row.id,
        },
      });
      await notify(
        tx,
        row.providerId,
        "Payment " + status,
        row.reference + " · " + rupees(row.paise),
      );
    }
    return {};
  });
}
export function activePlan(tx: Tx, ownerId: string, now = new Date()) {
  return tx.sale.findFirst({
    where: {
      ownerId,
      kind: { in: subscription },
      status: "CONFIRMED",
      starts: { lte: now },
      ends: { gt: now },
    },
  });
}
export async function uniqueRef(tx: Tx, reference: string) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${reference}))`;
  check(
    !(await tx.sale.findUnique({ where: { reference } })) &&
      !(await tx.settlement.findUnique({ where: { reference } })),
    "Reference already used",
    409,
  );
}
