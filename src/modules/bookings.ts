import {
  Actor,
  Input,
  Tx,
  admin,
  check,
  notify,
  notifyTeam,
  text,
  amount,
} from "./core";
import { db } from "../lib/db";
import { flow, day, times, rupees } from "../lib/catalog";
import { accrue } from "./billing";
import { randomUUID } from "node:crypto";
import { live, passOffer } from "./dispatch";
async function available(
  tx: Tx,
  serviceId: string,
  clientId: string,
  date: string,
  time: string,
  pin: string,
  except?: string,
) {
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      day() <= date &&
      date <= day(30) &&
      new Date(date + "T00:00Z").toJSON()?.slice(0, 10) === date &&
      times.includes(time) &&
      Date.parse(date + "T" + time + ":00+05:30") > Date.now(),
    "Pick a future IST slot within 30 days.",
    400,
  );
  const service = await tx.service.findFirstOrThrow({
    where: { ...live, id: serviceId },
    include: {
      provider: { select: { unavailableDates: true } },
      availability: true,
    },
  });
  check(
    service.providerId !== clientId,
    "You cannot book your own service.",
    400,
  );
  check(
    service.city &&
      (await tx.serviceArea.findFirst({
        where: { city: service.city, isActive: true },
      })),
    "Service area paused",
    409,
  );
  check(
    /^[1-9]\d{5}$/.test(pin) &&
      (!service.pins.length || service.pins.includes(pin)),
    "PIN outside service area",
    400,
  );
  check(
    !service.provider.unavailableDates.includes(date) &&
      service.availability.some(
        (a) =>
          a.dayOfWeek === new Date(date).getUTCDay() &&
          a.isAvailable &&
          time >= a.startTime &&
          time < a.endTime,
      ),
    "Outside provider hours",
    409,
  );
  const busy = await tx.booking.findFirst({
    where: {
      providerId: service.providerId,
      scheduledDate: date,
      scheduledTime: time,
      status: { notIn: ["CANCELLED", "REJECTED", "COMPLETED", "REFUNDED"] },
      ...(except ? { id: { not: except } } : {}),
    },
  });
  check(!busy, "Provider already booked. Try another slot.", 409);
  return service;
}
export const bookingActions = [
  "book",
  "next",
  "cancel",
  "reschedule",
  "quote",
  "approvePrice",
  "declinePrice",
  "review",
  "dispute",
  "message",
  "resolve",
  "received",
  "reassign",
];
export async function booking(d: Input, u: Actor) {
  return db.$transaction(async (tx) => {
    if (d.action === "book") {
      let plan = null;
      if (d.agreement) {
        await tx.$queryRaw`SELECT id FROM "Agreement" WHERE id=${d.agreement} FOR UPDATE`;
        plan = await tx.agreement.findFirstOrThrow({
          where: {
            id: d.agreement,
            clientId: u.id,
            status: "ACTIVE",
            until: { gt: d.date },
          },
          include: {
            source: true,
            bookings: { where: { status: { not: "CANCELLED" } } },
          },
        });
        check(
          plan.bookings.length < plan.visits &&
            plan.bookings.every((b) => b.status === "COMPLETED"),
          "No visit available or another visit pending",
          409,
        );
        d = {
          ...d,
          id: plan.source.serviceId,
          pin: plan.source.pin || "",
          paise: "0",
          auto: "",
          save: "",
        };
      }
      const s = await available(tx, text(d.id), u.id, d.date, d.time, d.pin);
      if (plan) {
        check(s.providerId === plan.providerId);
        s.pricePaise = 0;
      }
      check(
        Number(d.paise) === s.pricePaise,
        "Price changed. Refresh and review.",
        409,
      );
      const line = plan ? plan.source.serviceAddress : text(d.address, 8, 240);
      const b = await tx.booking.create({
        data: {
          bookingNumber: "BMS-" + randomUUID().slice(0, 12).toUpperCase(),
          clientId: u.id,
          providerId: s.providerId,
          serviceId: s.id,
          scheduledDate: d.date,
          scheduledTime: d.time,
          pin: d.pin,
          agreementId: plan?.id,
          serviceAddress: plan ? line : line + ", " + s.city + " " + d.pin,
          basePrice: s.basePrice,
          finalPrice: s.basePrice,
          agreedPaise: s.pricePaise,
          platformFee: 0,
          bookingType: plan ? "AMC" : d.auto === "on" ? "AUTO" : "NORMAL",
          specialInstructions: d.notes?.slice(0, 400),
          timeline: { create: { status: "PENDING", performedBy: u.id } },
        },
      });
      if (d.save === "on")
        await tx.savedAddress.createMany({
          data: [{ userId: u.id, city: s.city!, line, pin: d.pin }],
          skipDuplicates: true,
        });
      await notify(
        tx,
        b.providerId,
        "New booking",
        b.bookingNumber + " · " + s.title + " · " + d.date + " " + d.time,
      );
      await notify(
        tx,
        u.id,
        "Request sent",
        b.bookingNumber + " · Awaiting provider acceptance",
      );
      return { message: "Booking requested · " + b.bookingNumber };
    }
    const b = await tx.booking.findUniqueOrThrow({
      where: { id: text(d.id) },
      include: { service: true, disputes: true },
    });
    const client = u.id === b.clientId,
      provider = u.id === b.providerId,
      staff = admin(u.role);
    check(client || provider || staff);
    if (b.agreementId) {
      check(!["reassign", "quote", "received"].includes(d.action));
      if (d.action === "reschedule")
        check(
          await tx.agreement.findFirst({
            where: {
              id: b.agreementId,
              status: "ACTIVE",
              until: { gt: d.date },
            },
          }),
        );
    }
    check(
      b.revision === Number(d.revision),
      "Booking changed. Refresh and try again.",
      409,
    );
    const now = new Date(),
      i = flow.indexOf(b.status),
      early = i >= 0 && i < 4;
    const open = b.disputes.find((v) => v.status === "OPEN");
    let status = b.status,
      event = d.action;
    const patch: import("@prisma/client").Prisma.BookingUncheckedUpdateInput = {
      revision: { increment: 1 },
    };
    if (d.action === "dispute") {
      check((client || provider) && !open);
      await tx.dispute.create({
        data: {
          bookingId: b.id,
          raisedBy: u.id,
          description: text(d.reason, 5, 1000),
          disputeType: "OTHER",
        },
      });
      await notifyTeam(tx, "Support request", b.bookingNumber);
    } else if (d.action === "message") {
      check(open);
      await tx.disputeMessage.create({
        data: {
          senderId: u.id,
          disputeId: open.id,
          message: text(d.message, 1, 1000),
        },
      });
    } else if (d.action === "resolve") {
      check(staff && open && !client && !provider);
      await tx.dispute.update({
        where: { id: open.id },
        data: {
          status: "RESOLVED",
          assignedTo: u.id,
          resolution: text(d.reason, 3, 1000),
          resolvedAt: now,
        },
      });
    } else if (d.action === "review") {
      const rating = Number(d.rating);
      check(
        client &&
          b.status === "COMPLETED" &&
          Number.isInteger(rating) &&
          rating >= 1 &&
          rating <= 5,
      );
      await tx.review.create({
        data: {
          bookingId: b.id,
          reviewerId: u.id,
          reviewedId: b.providerId,
          serviceId: b.serviceId,
          rating,
          comment: d.comment?.slice(0, 500),
          isVerified: true,
        },
      });
      await ratings(tx, b.serviceId);
    } else if (d.action === "received") {
      check(provider && b.status === "COMPLETED" && b.paymentStatus !== "PAID");
      patch.paymentStatus = "PAID";
      await tx.payment.create({
        data: {
          bookingId: b.id,
          amount: b.finalPrice,
          paymentMethod: d.method === "UPI" ? "UPI" : "CASH",
          status: "SUCCESS",
        },
      });
      await tx.invoice.update({
        where: { bookingId: b.id },
        data: { status: "PAID" },
      });
    } else if (d.action === "cancel") {
      check(early || (staff && open && i >= 0 && i < 6));
      if (
        provider &&
        i === 0 &&
        b.bookingType === "AUTO" &&
        !open &&
        !b.quotedPaise &&
        Date.parse(b.scheduledDate + "T" + b.scheduledTime + ":00+05:30") >
          Date.now() &&
        (await passOffer(tx, b, "Provider declined"))
      )
        return { message: "Request passed to another provider." };
      status = "CANCELLED";
      patch.cancelledBy = u.id;
      patch.cancelledAt = now;
      patch.cancellationReason = text(d.reason, 2, 300);
      if (provider)
        await notifyTeam(tx, "Reassignment needed", b.bookingNumber);
    } else if (d.action === "reschedule" || d.action === "reassign") {
      const move = d.action === "reassign";
      check(
        (client || staff) &&
          (early || (move && b.status === "CANCELLED")) &&
          !open,
      );
      const s = await available(
        tx,
        move ? text(d.service) : b.serviceId,
        b.clientId,
        d.date,
        d.time,
        b.pin!,
        b.id,
      );
      check(
        s.categoryId === b.service.categoryId && s.city === b.service.city,
        "Select same service and city",
        400,
      );
      if (move) {
        check(client, "Only customers can approve a replacement price");
        check(s.pricePaise === Number(d.paise), "Price changed", 409);
        await notify(tx, s.providerId, "Replacement request", b.bookingNumber);
        Object.assign(patch, {
          serviceId: s.id,
          providerId: s.providerId,
          basePrice: s.basePrice,
          finalPrice: s.basePrice,
          agreedPaise: s.pricePaise,
          cancelledAt: null,
          cancellationReason: null,
          cancelledBy: null,
        });
      }
      status = "PENDING";
      Object.assign(patch, {
        scheduledDate: d.date,
        scheduledTime: d.time,
        assignedAt: null,
        technicianId: null,
        bookingType: b.agreementId ? "AMC" : "NORMAL",
        quotedPaise: null,
        acceptedAt: null,
        onTheWayAt: null,
        arrivedAt: null,
      });
      await tx.negotiation.updateMany({
        where: { bookingId: b.id, status: "PENDING" },
        data: { status: "REJECTED" },
      });
    } else if (d.action === "quote") {
      check(provider && u.approved && early && !b.quotedPaise);
      const paise = amount(d.price);
      patch.quotedPaise = paise;
      await tx.negotiation.create({
        data: {
          bookingId: b.id,
          serviceId: b.serviceId,
          proposedBy: u.id,
          proposedPrice: paise / 100,
          message: text(d.reason, 2, 400),
        },
      });
      event = "Price proposed " + rupees(paise);
    } else if (d.action === "approvePrice" || d.action === "declinePrice") {
      check(client && b.quotedPaise && early);
      const yes = d.action === "approvePrice";
      if (yes) {
        patch.agreedPaise = b.quotedPaise;
        patch.finalPrice = b.quotedPaise / 100;
      }
      patch.quotedPaise = null;
      await tx.negotiation.updateMany({
        where: { bookingId: b.id, status: "PENDING" },
        data: { status: yes ? "ACCEPTED" : "REJECTED", respondedAt: now },
      });
    } else {
      check(
        d.action === "next" && i >= 0 && i < 6 && !b.quotedPaise && !open,
        "Resolve any open quote or dispute first.",
        409,
      );
      check(i === 5 ? client : provider && u.approved);
      status = flow[i + 1];
      event = status;
      if (i === 0) {
        check(
          Date.parse(b.scheduledDate + "T" + b.scheduledTime + ":00+05:30") >
            Date.now(),
          "This slot has passed. Reschedule first.",
          409,
        );
        patch.acceptedAt = now;
      }
      if (i === 1) patch.onTheWayAt = now;
      if (i === 2) patch.arrivedAt = now;
      if (i === 3) {
        check(
          Date.parse(b.scheduledDate + "T" + b.scheduledTime + ":00+05:30") <=
            Date.now(),
          "Scheduled time has not arrived",
          400,
        );
        patch.startedAt = now;
      }
      if (i === 5) {
        patch.completedAt = now;
        patch.providerEarnings = b.finalPrice;
        if (!b.agreementId) await accrue(tx, b, now);
        else patch.paymentStatus = "PAID";
        await tx.invoice.create({
          data: {
            bookingId: b.id,
            invoiceNumber: "INV-" + b.bookingNumber,
            clientId: b.clientId,
            providerId: b.providerId,
            ...(b.agreementId ? { status: "PAID" } : {}),
            subtotal: b.finalPrice,
            gstRate: 0,
            totalAmount: b.finalPrice,
          },
        });
        await tx.service.update({
          where: { id: b.serviceId },
          data: { totalBookings: { increment: 1 } },
        });
      }
    }
    check(
      (
        await tx.booking.updateMany({
          where: { id: b.id, revision: b.revision },
          data: { ...patch, status },
        })
      ).count,
      "Another update won. Refresh.",
      409,
    );
    await tx.bookingTimeline.create({
      data: { bookingId: b.id, status, description: event, performedBy: u.id },
    });
    for (const id of [b.clientId, b.providerId])
      await notify(tx, id, b.bookingNumber, event + " · " + status);
    return { message: "Updated · " + b.bookingNumber };
  });
}
export async function ratings(tx: Tx, serviceId: string) {
  const r = await tx.review.aggregate({
    where: { serviceId, isFlagged: false },
    _avg: { rating: true },
    _count: true,
  });
  await tx.service.update({
    where: { id: serviceId },
    data: { averageRating: r._avg.rating || 0, totalReviews: r._count },
  });
}
