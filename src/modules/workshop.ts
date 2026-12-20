import { db } from "../lib/db";
import { day, rupees } from "../lib/catalog";
import { Actor, Input, check, notify, amount, text, admin } from "./core";
import { activePlan, lock, uniqueRef } from "./billing";
import { allowed } from "../lib/access";
import { z } from "zod";
export const workshopActions = [
  "addCrew",
  "attendance",
  "toggleCrew",
  "assign",
  "part",
  "stock",
  "offerAMC",
  "acceptAMC",
  "activateAMC",
  "declineAMC",
  "collectAMC",
];
const qty = z.coerce.number().int().min(1).max(100000);
export function workshop(d: Input, u: Actor) {
  return db.$transaction(async (tx) => {
    const ownerId = u.id,
      id = d.id;
    if (d.action === "collectAMC") {
      check(allowed(u.role, "Revenue"));
      const plan = await tx.agreement.findFirstOrThrow({
        where: { id: text(id), starts: { not: null }, receipt: null },
      });
      const reference = text(d.reference, 6, 60).toUpperCase();
      check(/^[A-Z0-9-]+$/.test(reference));
      await uniqueRef(tx, reference);
      check(
        (
          await tx.agreement.updateMany({
            where: { id: plan.id, receipt: null },
            data: { receipt: reference },
          })
        ).count,
      );
      const paise = Math.round(plan.price * 0.15);
      await tx.sale.create({
        data: {
          ownerId: plan.providerId,
          kind: "AMC",
          label: "AMC " + plan.id,
          reference,
          paise,
          status: "CONFIRMED",
          verifiedAt: new Date(),
          verifiedBy: u.id,
        },
      });
      await tx.adminLog.create({
        data: {
          adminId: u.id,
          action: d.action,
          targetType: "Agreement",
          targetId: plan.id,
        },
      });
      await notify(
        tx,
        plan.providerId,
        "AMC शुल्क मिला",
        rupees(paise) + " · " + reference,
      );
      return {};
    }
    check(!admin(u.role));
    if (["acceptAMC", "declineAMC", "activateAMC"].includes(d.action)) {
      const plan = await tx.agreement.findUniqueOrThrow({
        where: { id: text(id) },
      });
      const active = d.action === "activateAMC",
        cancel = d.action === "declineAMC";
      check(
        active
          ? plan.providerId === ownerId && u.approved
          : plan.clientId === ownerId ||
              (cancel && plan.providerId === ownerId),
      );
      check(
        cancel
          ? ["ACCEPTED", "OFFERED"].includes(plan.status)
          : plan.status === (active ? "ACCEPTED" : "OFFERED"),
      );
      const status = active ? "ACTIVE" : cancel ? "DECLINED" : "ACCEPTED";
      check(
        (
          await tx.agreement.updateMany({
            where: { id: plan.id, status: plan.status },
            data: {
              status,
              ...(active ? { starts: day(), until: day(365) } : {}),
            },
          })
        ).count,
        "Already changed",
        409,
      );
      await notify(
        tx,
        ownerId === plan.providerId ? plan.clientId : plan.providerId,
        "AMC · " + status,
        rupees(plan.price) + " · " + plan.visits + " visits",
      );
      return {};
    }
    check(u.approved);
    await lock(tx, ownerId);
    if (d.action === "offerAMC") {
      const b = await tx.booking.findFirstOrThrow({
        where: {
          id: text(id),
          providerId: ownerId,
          status: "COMPLETED",
          agreementId: null,
        },
      });
      const price = amount(d.price),
        visits = z.coerce.number().int().min(1).max(12).parse(d.visits);
      check(d.agree === "on");
      await tx.agreement.create({
        data: {
          providerId: ownerId,
          sourceId: b.id,
          clientId: b.clientId,
          terms: text(d.terms, 10, 600),
          price,
          visits,
        },
      });
      await notify(
        tx,
        b.clientId,
        "सालाना सेवा का प्रस्ताव",
        b.bookingNumber + " · " + rupees(price),
      );
      return {};
    }
    check(
      (await activePlan(tx, ownerId))?.kind === "BUSINESS",
      "Business plan required",
      403,
    );
    if (d.action === "addCrew") {
      await tx.crew.create({
        data: {
          ownerId,
          name: text(d.name, 2, 60),
          phone: z
            .string()
            .regex(/^[6-9]\d{9}$/)
            .parse(d.phone),
        },
      });
    } else if (["attendance", "toggleCrew", "assign"].includes(d.action)) {
      const person = await tx.crew.findFirstOrThrow({
        where: { id: text(id), ownerId },
      });
      if (d.action === "toggleCrew") {
        if (person.active)
          check(
            !(await tx.booking.count({
              where: {
                technicianId: id,
                status: {
                  notIn: ["CANCELLED", "COMPLETED", "REJECTED", "REFUNDED"],
                },
              },
            })),
            "Reassign pending work first",
            409,
          );
        await tx.crew.update({
          where: { id },
          data: { active: !person.active },
        });
      } else {
        check(person.active);
        const date = day();
        if (d.action === "attendance") {
          const present = d.present === "yes";
          await tx.attendance.upsert({
            where: { crewId_date: { crewId: id, date } },
            create: { crewId: id, date, present },
            update: { present },
          });
        } else {
          const job = await tx.booking.findFirstOrThrow({
            where: { id: text(d.job), providerId: ownerId, status: "ACCEPTED" },
          });
          const timestamp = new Date();
          check(
            (
              await tx.booking.updateMany({
                where: { id: job.id, revision: job.revision },
                data: {
                  technicianId: id,
                  assignedAt: timestamp,
                  revision: { increment: 1 },
                },
              })
            ).count,
          );
          await tx.bookingTimeline.create({
            data: {
              bookingId: job.id,
              status: job.status,
              performedBy: ownerId,
              description: "Technician · " + person.name,
            },
          });
          await notify(
            tx,
            job.clientId,
            job.bookingNumber,
            "कारीगर · " + person.name,
          );
        }
      }
    } else if (d.action === "part") {
      await tx.part.create({
        data: {
          ownerId,
          sku: text(d.sku, 1, 40).toUpperCase(),
          name: text(d.name, 2, 80),
          cost: amount(d.cost),
          minimum: qty.parse(d.minimum),
        },
      });
    } else {
      check(d.action === "stock");
      const part = await tx.part.findFirstOrThrow({
        where: { ownerId, id: text(id) },
      });
      const delta = qty.parse(d.quantity) * (d.direction === "out" ? -1 : 1);
      const job = d.job
        ? await tx.booking.findFirstOrThrow({
            where: {
              bookingNumber: text(d.job),
              providerId: ownerId,
              status: {
                in: ["IN_PROGRESS", "COMPLETION_PENDING", "COMPLETED"],
              },
            },
          })
        : null;
      check(
        part.available + delta >= 0 && part.available + delta <= 1000000,
        "Check available stock",
        409,
      );
      await tx.part.update({
        where: { id },
        data: { available: { increment: delta } },
      });
      await tx.movement.create({
        data: {
          partId: id,
          delta,
          cost: part.cost,
          note: text(d.note, 2, 100),
          bookingId: job?.id,
        },
      });
      if (delta < 0 && part.available + delta <= part.minimum)
        await notify(
          tx,
          ownerId,
          "स्टॉक कम है",
          part.name + " · " + (part.available + delta),
        );
    }
    return {};
  });
}
export async function workshopData(u: Actor, view: string) {
  const pro = view === "Provider" && u.approved && !admin(u.role);
  const finance = view === "Admin" && allowed(u.role, "Revenue");
  const ownerId = u.id;
  const [team, parts, contracts, plan] = await Promise.all([
    pro
      ? db.crew.findMany({
          where: { ownerId },
          include: { attendance: { orderBy: { date: "desc" }, take: 31 } },
        })
      : [],
    pro
      ? db.part.findMany({
          where: { ownerId },
          include: {
            movements: {
              orderBy: { createdAt: "desc" },
              take: 20,
              include: { booking: { select: { bookingNumber: true } } },
            },
          },
        })
      : [],
    pro || finance || (view === "Customer" && !admin(u.role))
      ? db.agreement.findMany({
          where: finance
            ? { starts: { not: null }, receipt: null }
            : pro
              ? { providerId: ownerId }
              : { clientId: ownerId },
          include: {
            source: {
              select: {
                bookingNumber: true,
                service: { select: { title: true } },
                provider: { select: { name: true } },
                client: { select: { name: true } },
              },
            },
            bookings: {
              where: { status: { not: "CANCELLED" } },
              select: { status: true, scheduledDate: true },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : [],
    pro ? activePlan(db, ownerId) : null,
  ]);
  return { team, parts, contracts, business: plan?.kind === "BUSINESS" };
}
export async function maintain() {
  const today = day();
  const rows = await db.agreement.findMany({
    where: { status: "ACTIVE" },
    include: {
      bookings: {
        where: { status: { not: "CANCELLED" } },
        select: { status: true },
      },
    },
  });
  for (const row of rows) {
    const expired = row.until! <= today;
    const renewal = row.until! <= day(14);
    const n = row.bookings.length;
    const due =
      n < row.visits &&
      row.bookings.every((b) => b.status === "COMPLETED") &&
      day(Math.floor((365 * n) / row.visits), new Date(row.starts!)) <= today;
    const reminder = expired
      ? "Expired"
      : renewal
        ? "Renewal due"
        : due
          ? "Visit " + (n + 1) + " due"
          : "";
    if (!reminder || reminder === row.reminder) continue;
    await db.$transaction(async (tx) => {
      if (
        !(
          await tx.agreement.updateMany({
            where: { id: row.id, status: "ACTIVE", reminder: row.reminder },
            data: { reminder, ...(expired ? { status: "EXPIRED" } : {}) },
          })
        ).count
      )
        return;
      for (const id of [row.providerId, row.clientId])
        await notify(
          tx,
          id,
          "AMC · " + reminder,
          "Plan ends " + row.until + " · " + n + "/" + row.visits,
        );
    });
  }
}
