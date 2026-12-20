import { db } from "../lib/db";
import {
  plans,
  boost,
  subscription,
  cities,
  day,
  month,
  rupees,
} from "../lib/catalog";
import {
  Actor,
  Input,
  check,
  admin,
  notify,
  notifyTeam,
  text,
  amount,
} from "./core";
import { lock, uniqueRef } from "./billing";
export const saleActions = [
  "buy",
  "confirmSale",
  "rejectSale",
  "record",
  "stopAd",
];
export async function commerce(d: Input, u: Actor) {
  return db.$transaction(async (tx) => {
    const now = new Date();
    if (d.action === "buy" || d.action === "record") {
      const kind = d.kind;
      const purchase = d.action === "buy";
      let paise: number,
        label: string,
        url: string | null = null,
        city: string | null = null,
        ends: Date | null = null,
        starts: Date | null = null;
      if (purchase) {
        check(
          u.approved &&
            !admin(u.role) &&
            Object.hasOwn(plans, kind) &&
            process.env.PLATFORM_UPI,
        );
        await lock(tx, u.id);
        const group = boost.includes(kind) ? boost : subscription;
        check(
          !(await tx.sale.findFirst({
            where: {
              ownerId: u.id,
              kind: { in: group },
              OR: [
                { status: "SUBMITTED" },
                { status: "CONFIRMED", ends: { gt: now } },
              ],
            },
          })),
          "Plan already active or being reviewed",
          409,
        );
        paise = plans[kind as keyof typeof plans].price;
        label = u.name;
      } else {
        check(
          admin(u.role) &&
            [
              "AD",
              "EXPENSE",
              "AMC",
              "COMMERCIAL",
              "AFFILIATE",
              "REFUND",
            ].includes(kind),
        );
        paise = amount(d.amount);
        label = text(d.label, 2, 90);
        if (kind === "AD") {
          check(
            cities.includes(d.city) &&
              /^https:\/\//.test(d.url) &&
              URL.canParse(d.url) &&
              !new URL(d.url).username,
            "Check city and HTTPS URL",
            400,
          );
          city = d.city;
          url = text(d.url, 10, 500);
          starts = new Date(d.start + "T00:00:00+05:30");
          ends = new Date(d.end + "T00:00:00+05:30");
          check(
            ends > starts && ends > now && d.start >= day(),
            "Check campaign dates",
            400,
          );
        }
      }
      const reference = text(d.reference, 6, 60).toUpperCase();
      check(/^[A-Z0-9-]+$/.test(reference), "Invalid reference", 400);
      await uniqueRef(tx, reference);
      const sale = await tx.sale.create({
        data: {
          kind,
          label,
          paise,
          reference,
          ownerId: u.id,
          url,
          city,
          starts,
          ends,
          ...(!purchase
            ? { status: "CONFIRMED", verifiedAt: now, verifiedBy: u.id }
            : {}),
        },
      });
      if (purchase)
        await notifyTeam(
          tx,
          "Payment review",
          label + " · " + kind + " · " + rupees(paise),
        );
      else
        await tx.adminLog.create({
          data: {
            adminId: u.id,
            action: kind,
            targetType: "Sale",
            targetId: sale.id,
          },
        });
    } else {
      check(admin(u.role));
      const row = await tx.sale.findUniqueOrThrow({
        where: { id: text(d.id) },
      });
      if (d.action === "stopAd") {
        check(row.kind === "AD" && row.status === "CONFIRMED");
        await tx.sale.update({ where: { id: row.id }, data: { ends: now } });
      } else {
        check(
          !row.reference.startsWith("plink_") &&
            row.ownerId !== u.id &&
            row.status === "SUBMITTED" &&
            Object.hasOwn(plans, row.kind),
        );
        await lock(tx, row.ownerId);
        const ok = d.action === "confirmSale";
        const status = ok ? "CONFIRMED" : "REJECTED";
        const ends = new Date(
          +now + plans[row.kind as keyof typeof plans].days * 86400000,
        );
        check(
          (
            await tx.sale.updateMany({
              where: { id: row.id, status: "SUBMITTED" },
              data: {
                status,
                verifiedAt: now,
                verifiedBy: u.id,
                ...(ok ? { starts: now, ends } : {}),
              },
            })
          ).count,
          "Already reviewed",
          409,
        );
        await notify(
          tx,
          row.ownerId,
          row.kind + " · " + status,
          row.reference + " · " + rupees(row.paise),
        );
      }
      await tx.adminLog.create({
        data: {
          adminId: u.id,
          action: d.action,
          targetType: "Sale",
          targetId: row.id,
        },
      });
    }
    return {};
  });
}
export async function businessStats() {
  const now = new Date();
  const [sales, fees, charges, activity, repeat, online, applications] =
    await Promise.all([
      db.sale.findMany({
        where: { status: "CONFIRMED" },
        select: { kind: true, paise: true, verifiedAt: true },
      }),
      db.settlement.findMany({
        where: { status: "CONFIRMED" },
        select: { paise: true, verifiedAt: true, createdAt: true },
      }),
      db.providerCharge.aggregate({ _sum: { paise: true } }),
      db.booking.groupBy({
        by: ["serviceId", "status"],
        _count: true,
        _sum: { agreedPaise: true },
      }),
      db.booking.groupBy({
        by: ["clientId"],
        where: { status: "COMPLETED" },
        _count: true,
      }),
      db.user.count({
        where: {
          online: true,
          status: "ACTIVE",
          providerKyc: { some: { verificationStatus: "APPROVED" } },
        },
      }),
      db.providerKyc.count({ where: { verificationStatus: "PENDING" } }),
    ]);
  const locations = new Map(
    (await db.service.findMany({ select: { id: true, city: true } })).map(
      (s) => [s.id, s.city],
    ),
  );
  const receipts = [
    ...sales.map((s) => ({ ...s, date: s.verifiedAt! })),
    ...fees.map((f) => ({
      kind: "USAGE",
      paise: f.paise,
      date: f.verifiedAt || f.createdAt,
    })),
  ];
  const sum = (rows: typeof receipts) => rows.reduce((a, s) => a + s.paise, 0);
  const income = receipts.filter(
    (s) => !["EXPENSE", "REFUND"].includes(s.kind),
  );
  const period = income.filter((s) => month(s.date) === month(now));
  const costs = sum(
    receipts.filter(
      (s) =>
        ["EXPENSE", "REFUND"].includes(s.kind) && month(s.date) === month(now),
    ),
  );
  return {
    online,
    applications,
    repeat: repeat.filter((x) => x._count > 1).length,
    customers: repeat.length,
    today: sum(period.filter((s) => day(0, s.date) === day())),
    monthly: sum(period),
    costs,
    net: sum(period) - costs,
    outstanding:
      (charges._sum.paise || 0) - sum(income.filter((s) => s.kind === "USAGE")),
    split: [...new Set(period.map((s) => s.kind))].map((kind) => ({
      kind,
      value: sum(period.filter((s) => s.kind === kind)),
    })),
    trend: Array.from({ length: 7 }, (_, i) => ({
      date: day(i - 6),
      value: sum(periodOrPrior(day(i - 6))),
    })),
    cities: cities.map((city) => {
      const rows = activity.filter((r) => locations.get(r.serviceId) === city);
      return {
        city,
        total: rows.reduce((a, r) => a + r._count, 0),
        cancelled: rows
          .filter((r) => r.status === "CANCELLED")
          .reduce((a, r) => a + r._count, 0),
        value: rows
          .filter((r) => r.status === "COMPLETED")
          .reduce((a, r) => a + (r._sum.agreedPaise || 0), 0),
      };
    }),
  };
  function periodOrPrior(date: string) {
    return income.filter((r) => day(0, r.date) === date);
  }
}
