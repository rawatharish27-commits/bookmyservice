import { permit, departments } from "../lib/access";
import { activePlan, lock } from "./billing";
import { plans } from "../lib/catalog";
import { db } from "../lib/db";
import { cities, state, day, times } from "../lib/catalog";
import {
  Actor,
  Input,
  admin,
  check,
  text,
  amount,
  notify,
  notifyTeam,
  policies,
} from "./core";
import { ratings } from "./bookings";

export async function change(d: Input, u: Actor) {
  check(permit(u.role, d.action));
  const id = text(d.id || u.id);
  return db.$transaction(async (tx) => {
    const where = { id: u.id };
    switch (d.action) {
      case "consent": {
        const version = (await policies()).version;
        check(d.version === version && d.agree === "on");
        await tx.consent.createMany({
          data: [{ userId: u.id, digest: version }],
          skipDuplicates: true,
        });
        break;
      }
      case "addEmail": {
        const email = text(d.email, 5, 240).toLowerCase();
        check(
          !u.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),
          "Enter a valid email.",
          400,
        );
        await tx.user.update({ where, data: { email, emailVerified: false } });
        break;
      }
      case "profile":
        check(cities.includes(d.city));
        await tx.user.update({
          where,
          data: {
            name: text(d.name, 2, 70),
            city: d.city,
            state: state(d.city),
          },
        });
        break;
      case "read":
        await tx.notification.updateMany({
          where: { userId: u.id, isRead: false },
          data: { isRead: true, readAt: new Date() },
        });
        break;
      case "removeAddress":
        await tx.savedAddress.deleteMany({ where: { id, userId: u.id } });
        break;
      case "close":
        check(!admin(u.role));
        await notifyTeam(tx, "Closure requested", u.id);
        await notify(
          tx,
          u.id,
          "Account closure requested",
          "Support will check unsettled balances and bookings.",
        );
        break;
      case "favorite": {
        const pair = { userId: u.id, serviceId: id };
        if (!(await tx.favorite.deleteMany({ where: pair })).count)
          await tx.favorite.create({ data: pair });
        break;
      }
      case "wait": {
        check(cities.includes(d.city));
        const categoryId = Number(d.categoryId);
        await tx.serviceCategory.findUniqueOrThrow({
          where: { id: categoryId },
        });
        await tx.waitlist.createMany({
          data: [{ clientId: u.id, categoryId, city: d.city }],
          skipDuplicates: true,
        });
        await notifyTeam(tx, "Local demand", d.city + " · " + categoryId);
        return { message: "On the waitlist. We will notify you here." };
      }
      case "apply": {
        check(!u.approved && !admin(u.role));
        const file = text(d.proof, 30, 1450000);
        const match = file.match(
          /^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/=]+)$/,
        );
        check(match, "Please upload a JPEG, PNG or WebP below 1 MB.", 400);
        const proof = Buffer.from(match[2], "base64");
        check(
          proof.length <= 1048576 &&
            Number.isInteger(Number(d.years)) &&
            Number(d.years) >= 0 &&
            Number(d.years) <= 80,
          "Check file size and experience",
          400,
        );
        await tx.user.update({
          where,
          data: {
            bio: text(d.bio, 10, 600),
            experience: Number(d.years),
            role: { connect: { name: "PROVIDER" } },
          },
        });
        const data = {
          documentType: "WORK_SAMPLE",
          documentNumber: "",
          documentFrontUrl: "",
          selfieUrl: "",
          verificationStatus: "PENDING",
          proof,
          mime: "image/" + match[1],
          rejectionReason: null,
        };
        await tx.providerKyc.upsert({
          where: { providerId: u.id },
          create: { providerId: u.id, ...data },
          update: data,
        });
        await notifyTeam(tx, "Review provider", u.name + " · " + u.city);
        break;
      }
      case "online":
        check(u.approved);
        await tx.user.update({ where, data: { online: !u.online } });
        break;
      case "holiday":
        check(
          u.approved && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.date >= day(),
        );
        check(
          !(await tx.booking.findFirst({
            where: {
              providerId: u.id,
              scheduledDate: d.date,
              status: { notIn: ["CANCELLED", "COMPLETED"] },
            },
          })),
          "Reschedule active bookings first",
          409,
        );
        await tx.user.update({
          where,
          data: {
            unavailableDates: u.off.includes(d.date)
              ? u.off.filter((v) => v !== d.date)
              : [...u.off.filter((v) => v >= day()), d.date],
          },
        });
        break;
      case "listing": {
        check(u.approved && cities.includes(d.city));
        const pins = (d.pins || "").split(/[, ]+/).filter(Boolean);
        check(
          pins.length <= 100 && pins.every((v) => /^[1-9]\d{5}$/.test(v)),
          "Check PIN codes",
          400,
        );
        const categoryId = Number(d.categoryId),
          pricePaise = amount(d.price);
        const days = [0, 1, 2, 3, 4, 5, 6].filter((n) => d["day" + n]);
        check(
          days.length &&
            times.includes(d.start) &&
            [...times, "19:00"].includes(d.end) &&
            d.end > d.start,
          "Select working days and hours",
          400,
        );
        const data = {
          pricePaise,
          basePrice: pricePaise / 100,
          pins,
          title: text(d.title, 3, 100),
          description: text(d.description, 5, 600),
          serviceDurationMinutes: 120,
          isApproved: false,
          isActive: false,
          approvalStatus: "PENDING",
          city: d.city,
          state: state(d.city),
          categoryId,
        };
        const availability = days.map((dayOfWeek) => ({
          dayOfWeek,
          startTime: d.start,
          endTime: d.end,
        }));
        if (d.id) {
          const old = await tx.service.findFirstOrThrow({
            where: { id, providerId: u.id },
          });
          check(
            old.categoryId === categoryId && old.city === d.city,
            "Create a new listing for another area or category.",
            400,
          );
          await tx.service.update({
            where: { id },
            data: {
              ...data,
              availability: { deleteMany: {}, create: availability },
            },
          });
        } else {
          check(
            !(await tx.service.findFirst({
              where: {
                providerId: u.id,
                city: d.city,
                categoryId,
                deletedAt: null,
              },
            })),
            "Edit your existing listing instead",
            409,
          );
          await lock(tx, u.id);
          const plan = await activePlan(tx, u.id);
          const limit = plan
            ? plans[plan.kind as keyof typeof plans].limit
            : u.starter
              ? 3
              : Infinity;
          check(
            (await tx.service.count({
              where: { providerId: u.id, deletedAt: null },
            })) < limit,
            "Listing limit reached. Edit an existing service or upgrade.",
            409,
          );
          await tx.service.create({
            data: {
              providerId: u.id,
              ...data,
              availability: { create: availability },
            },
          });
        }
        await notifyTeam(tx, "Listing for review", data.title);
        break;
      }
      case "pause": {
        const s = await tx.service.findFirstOrThrow({
          where: { id, providerId: u.id, isApproved: true },
        });
        await tx.service.update({
          where: { id },
          data: { isActive: !s.isActive },
        });
        break;
      }
      default: {
        check(admin(u.role));
        const superuser = u.role === "SUPER_ADMIN";
        switch (d.action) {
          case "verify":
          case "reject": {
            const approved = d.action === "verify";
            check(id !== u.id);
            const reason = approved ? null : text(d.reason, 3, 300);
            await tx.providerKyc.update({
              where: { providerId: id },
              data: {
                verifiedBy: u.id,
                verifiedAt: new Date(),
                verificationStatus: approved ? "APPROVED" : "REJECTED",
                rejectionReason: reason,
              },
            });
            await notify(
              tx,
              id,
              approved ? "Approved" : "Correction required",
              reason || "You can publish a service now.",
            );
            break;
          }
          case "publish":
          case "hide": {
            const yes = d.action === "publish";
            const s = await tx.service.update({
              where: { id },
              data: {
                isApproved: yes,
                isActive: yes,
                approvalStatus: yes ? "APPROVED" : "REJECTED",
                approvedBy: u.id,
                approvedAt: new Date(),
                rejectionReason: yes ? null : text(d.reason, 2, 300),
              },
            });
            await notify(
              tx,
              s.providerId,
              yes ? "Published" : "Listing hidden",
              s.title + " " + (s.rejectionReason || ""),
            );
            if (yes) {
              const where = { city: s.city!, categoryId: s.categoryId };
              const list = await tx.waitlist.findMany({ where });
              if (list.length)
                await tx.notification.createMany({
                  data: list.map((w) => ({
                    userId: w.clientId,
                    type: "AVAILABILITY",
                    title: "New service in " + s.city,
                    message: s.title,
                  })),
                });
              await tx.waitlist.deleteMany({ where });
            }
            break;
          }
          case "block":
          case "restore":
          case "promote":
          case "demote": {
            const target = await tx.user.findUniqueOrThrow({
              where: { id },
              include: { role: true },
            });
            check(
              target.id !== u.id &&
                target.role.name !== "SUPER_ADMIN" &&
                (superuser || !admin(target.role.name)),
            );
            if (["promote", "demote"].includes(d.action)) {
              check(
                superuser &&
                  (d.action === "promote"
                    ? target.role.name === "CLIENT" &&
                      (d.role === "ADMIN" ||
                        Object.hasOwn(departments, d.role)) &&
                      (d.role !== "CITY_MANAGER" ||
                        cities.includes(target.city || ""))
                    : admin(target.role.name)),
              );
              await tx.user.update({
                where: { id },
                data: {
                  role: {
                    connect: {
                      name: d.action === "promote" ? d.role : "CLIENT",
                    },
                  },
                },
              });
            } else {
              await tx.user.update({
                where: { id },
                data: { status: d.action === "block" ? "BLOCKED" : "ACTIVE" },
              });
              if (d.action === "block")
                await notifyTeam(
                  tx,
                  "Check open bookings for blocked account",
                  target.id,
                );
            }
            await tx.session.deleteMany({ where: { userId: id } });
            break;
          }
          case "area":
          case "category": {
            const where = { id: Number(id) };
            if (d.action === "area") {
              const a = await tx.serviceArea.findUniqueOrThrow({
                where: { id },
              });
              check(u.role !== "CITY_MANAGER" || a.city === u.city);
              await tx.serviceArea.update({
                where: { id },
                data: { isActive: !a.isActive },
              });
            } else {
              const c = await tx.serviceCategory.findUniqueOrThrow({ where });
              await tx.serviceCategory.update({
                where,
                data: { isActive: !c.isActive },
              });
            }
            break;
          }
          case "moderate": {
            const r = await tx.review.findUniqueOrThrow({ where: { id } });
            await tx.review.update({
              where: { id },
              data: { isFlagged: !r.isFlagged },
            });
            await ratings(tx, r.serviceId);
            break;
          }
          case "policy": {
            check(superuser);
            const p = await tx.legalPage.findUniqueOrThrow({
              where: { id: Number(id) },
            });
            check(
              p.pageType !== "PROVIDER",
              "Billing rules must be changed with the billing code.",
              400,
            );
            await tx.adminLog.create({
              data: {
                adminId: u.id,
                action: "ARCHIVE_POLICY",
                details: JSON.stringify(p),
              },
            });
            await tx.legalPage.update({
              where: { id: p.id },
              data: {
                version: String(Number(p.version) + 1),
                effectiveDate: day(),
                content: text(d.content, 20, 8000),
              },
            });
            break;
          }
          case "announce": {
            check(
              u.role !== "CITY_MANAGER" ||
                (cities.includes(d.city) && d.city === u.city),
            );
            const audience = await tx.user.findMany({
              where: {
                status: "ACTIVE",
                ...(cities.includes(d.city) ? { city: d.city } : {}),
              },
              select: { id: true },
            });
            await tx.notification.createMany({
              data: audience.map((a) => ({
                userId: a.id,
                type: "NEWS",
                title: "BookMyService",
                message: text(d.message, 3, 500),
              })),
            });
            break;
          }
          default:
            check(false, "Unknown action", 400);
        }
        await tx.adminLog.create({
          data: { adminId: u.id, action: d.action, targetId: id },
        });
      }
    }
    return { message: "Saved" };
  });
}
