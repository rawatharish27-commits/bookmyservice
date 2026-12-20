import { db } from "../lib/db";
import { notify, notifyTeam, Tx } from "./core";
export const live = {
  isActive: true,
  isApproved: true,
  deletedAt: null,
  category: { isActive: true },
  provider: {
    status: "ACTIVE",
    online: true,
    deletedAt: null,
    providerKyc: { some: { verificationStatus: "APPROVED" } },
  },
};

import { Booking, Service } from "@prisma/client";

// Match within the customer's location, slot, category and maximum approved price.
// A provider who already declined this request never receives it back.
export async function replacement(tx: Tx, b: Booking & { service: Service }) {
  if (
    !b.service.city ||
    !b.pin ||
    !(await tx.serviceArea.findFirst({
      where: { isActive: true, city: b.service.city },
    }))
  )
    return null;
  const prior = await tx.bookingTimeline.findMany({
    where: { bookingId: b.id, status: "OFFER_EXPIRED" },
    select: { metadata: true },
  });
  const skip = [
    b.clientId,
    b.providerId,
    ...prior.map((t) => t.metadata || ""),
  ];
  return tx.service.findFirst({
    where: {
      ...live,
      city: b.service.city,
      categoryId: b.service.categoryId,
      providerId: { notIn: skip },
      pricePaise: { lte: b.agreedPaise },
      OR: [{ pins: { isEmpty: true } }, { pins: { has: b.pin } }],
      availability: {
        some: {
          dayOfWeek: new Date(b.scheduledDate).getUTCDay(),
          startTime: { lte: b.scheduledTime },
          endTime: { gt: b.scheduledTime },
          isAvailable: true,
        },
      },
      provider: {
        ...live.provider,
        NOT: { unavailableDates: { has: b.scheduledDate } },
        providerBookings: {
          none: {
            scheduledDate: b.scheduledDate,
            scheduledTime: b.scheduledTime,
            status: {
              notIn: ["CANCELLED", "REJECTED", "COMPLETED", "REFUNDED"],
            },
          },
        },
      },
    },
    orderBy: [
      { totalBookings: "asc" },
      { averageRating: "desc" },
      { pricePaise: "asc" },
      { id: "asc" },
    ],
  });
}
export async function passOffer(
  tx: Tx,
  b: Booking & { service: Service },
  reason: string,
) {
  const alternative = await replacement(tx, b);
  if (!alternative) return false;
  const changed = await tx.booking.updateMany({
    where: { id: b.id, status: "PENDING", revision: b.revision },
    data: {
      revision: { increment: 1 },
      providerId: alternative.providerId,
      serviceId: alternative.id,
      agreedPaise: alternative.pricePaise,
      basePrice: alternative.basePrice,
      finalPrice: alternative.basePrice,
      assignedAt: new Date(),
    },
  });
  if (!changed.count) return false;
  await tx.bookingTimeline.create({
    data: {
      bookingId: b.id,
      status: "OFFER_EXPIRED",
      description: reason,
      metadata: b.providerId,
    },
  });
  await notify(
    tx,
    b.clientId,
    "Request reassigned",
    b.bookingNumber +
      " · " +
      alternative.title +
      " · ₹" +
      alternative.basePrice,
  );
  await notify(
    tx,
    alternative.providerId,
    "New request",
    b.bookingNumber + " · " + b.scheduledDate + " " + b.scheduledTime,
  );
  await notify(tx, b.providerId, "Request closed", b.bookingNumber);
  return true;
}
export async function sweep() {
  const before = new Date(Date.now() - 30 * 60000);
  const stale = await db.booking.findMany({
    where: {
      status: "PENDING",
      quotedPaise: null,
      updatedAt: { lt: before },
      disputes: { none: { status: "OPEN" } },
      OR: [{ bookingType: "AUTO" }, { assignedAt: null }],
    },
    take: 50,
    orderBy: { updatedAt: "asc" },
    include: { service: true },
  });
  for (const b of stale) {
    await db.$transaction(async (tx) => {
      if (
        b.bookingType === "AUTO" &&
        Date.parse(b.scheduledDate + "T" + b.scheduledTime + ":00+05:30") >
          Date.now() &&
        (await passOffer(tx, b, "Acceptance timed out"))
      )
        return;
      const changed = await tx.booking.updateMany({
        where: { id: b.id, revision: b.revision, status: "PENDING" },
        data: {
          assignedAt: new Date(),
          bookingType: b.agreementId ? "AMC" : "NORMAL",
          revision: { increment: 1 },
        },
      });
      if (changed.count) {
        await notify(
          tx,
          b.clientId,
          "Provider response delayed",
          b.bookingNumber +
            (b.agreementId
              ? " · Contact support or cancel."
              : " · You can change provider or cancel."),
        );
        await notifyTeam(tx, "Follow up pending booking", b.bookingNumber);
      }
    });
  }
}
