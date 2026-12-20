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
import { fee, month, rupees } from "../lib/catalog";
import { db } from "../lib/db";
import { Booking } from "@prisma/client";
async function lock(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${id} FOR NO KEY UPDATE`;
}
export async function accrue(tx: Tx, b: Booking, date: Date) {
  const period = month(date);
  const key = { providerId: b.providerId, month: period };
  await lock(tx, b.providerId);
  const count = await tx.providerCharge.count({ where: key });
  const paise = fee(count + 1) - fee(count);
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
        rupees(fee(count + 1)),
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
            data: { status, verifiedBy: u.id },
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
