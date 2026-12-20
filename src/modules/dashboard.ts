import { workshopData } from "./workshop";
import { gatewayEnabled } from "./gateway";
import { allowed } from "../lib/access";
import { businessStats } from "./commerce";
import { boost } from "../lib/catalog";
import { pushKey } from "./push";
import { db } from "../lib/db";
import { Actor, Input, admin, policies } from "./core";
import { live } from "./dispatch";
import { month, cities } from "../lib/catalog";
const person = { id: true, name: true };
const roleView = { ...person, phone: true };
const listing = {
  availability: true,
  category: true,
  provider: {
    select: { ...person, bio: true, experience: true, unavailableDates: true },
  },
  reviews: {
    where: { isFlagged: false },
    orderBy: { createdAt: "desc" as const },
    take: 5,
    select: { rating: true, comment: true },
  },
};
export async function dashboard(d: Input, u: Actor | null) {
  const area = cities.includes(d.city) ? d.city : "Mumbai";
  const [locations, categories, legal] = await Promise.all([
    db.serviceArea.findMany({ orderBy: { city: "asc" } }),
    db.serviceCategory.findMany({ orderBy: { id: "asc" } }),
    policies(),
  ]);
  const enabled = locations.some((a) => a.isActive && a.city === area);
  const page = Math.max(0, Math.min(10000, Number.parseInt(d.page) || 0)),
    size = 24;
  const staff = !!u && admin(u.role),
    ops = staff && d.view === "Admin",
    pro = !staff && d.view === "Provider";
  const q = (d.q || "").trim().slice(0, 80);
  const now = new Date();
  const visible = {
    status: "CONFIRMED",
    starts: { lte: now },
    ends: { gt: now },
  };
  const home =
    (!d.view || d.view === "Explore") &&
    !d.slug &&
    !q &&
    !d.pin &&
    !d.partner &&
    !staff;
  const ad = home
    ? await db.sale.findFirst({
        where: { ...visible, kind: "AD", city: area },
        select: { id: true, label: true, url: true },
        orderBy: { impressions: "asc" },
      })
    : null;
  const featured =
    home && enabled
      ? await db.service.findMany({
          where: {
            ...live,
            city: area,
            provider: {
              ...live.provider,
              sales: { some: { ...visible, kind: { in: boost } } },
            },
          },
          select: {
            id: true,
            title: true,
            providerId: true,
            pricePaise: true,
            provider: { select: person },
          },
          distinct: ["providerId"],
          orderBy: { updatedAt: "desc" },
        })
      : [];
  const services =
    enabled && (!d.view || d.view === "Explore") && !staff
      ? await db.service.findMany({
          where: {
            ...live,
            city: area,
            ...(d.slug ? { category: { slug: d.slug, isActive: true } } : {}),
            ...(d.partner ? { providerId: d.partner } : {}),
            ...(d.pin
              ? {
                  AND: [
                    {
                      OR: [
                        { pins: { isEmpty: true } },
                        { pins: { has: d.pin } },
                      ],
                    },
                  ],
                }
              : {}),
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    {
                      provider: { name: { contains: q, mode: "insensitive" } },
                    },
                    {
                      category: { name: { contains: q, mode: "insensitive" } },
                    },
                  ],
                }
              : {}),
          },
          include: listing,
          omit: {
            address: true,
            latitude: true,
            longitude: true,
            rejectionReason: true,
            approvedBy: true,
          },
          orderBy: [{ averageRating: "desc" }, { id: "asc" }],
          take: size + 1,
          skip: d.view === "Explore" ? page * size : 0,
        })
      : [];
  const base = {
    worker: process.env.DISPATCH_WORKER === "true",
    user: u,
    pushKey: pushKey(),
    services,
    locations,
    categories,
    ...legal,
    appleStore: process.env.APP_STORE_ID || "",
    playLive: process.env.PLAY_LIVE === "true",
    featured,
    sponsor:
      ad && ad.url
        ? { id: ad.id, name: ad.label, url: ad.url }
        : process.env.SPONSOR_NAME &&
            process.env.SPONSOR_URL?.startsWith("https://") &&
            URL.canParse(process.env.SPONSOR_URL) &&
            (!process.env.SPONSOR_CITY || process.env.SPONSOR_CITY === area)
          ? {
              id: "",
              name: process.env.SPONSOR_NAME.slice(0, 100),
              url: process.env.SPONSOR_URL,
            }
          : null,
    contact: process.env.SUPPORT_EMAIL || process.env.ADMIN_EMAIL,
    upi: process.env.PLATFORM_UPI || "",
    smtp: !!process.env.SMTP_URL,
  };
  if (!u) return base;
  const bookingWhere = {
    ...(ops ? {} : pro ? { providerId: u.id } : { clientId: u.id }),
    ...(d.status ? { status: d.status } : {}),
    ...(q
      ? { bookingNumber: { contains: q, mode: "insensitive" as const } }
      : {}),
  };
  const [
    bookings,
    notifications,
    favorites,
    saved,
    consent,
    owned,
    invites,
    charges,
    transfers,
    totals,
    earnings,
  ] = await Promise.all([
    db.booking.findMany({
      where: bookingWhere,
      take: size + 1,
      skip: page * size,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      include: {
        client: { select: roleView },
        provider: { select: roleView },
        service: { select: { title: true, city: true, categoryId: true } },
        timeline: { orderBy: { createdAt: "asc" } },
        invoice: true,
        review: true,
        disputes: { include: { messages: true } },
        negotiations: { where: { status: "PENDING" } },
      },
    }),
    db.notification.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.favorite.findMany({
      where: { userId: u.id },
      include: {
        service: {
          select: { id: true, title: true, city: true, providerId: true },
        },
      },
    }),
    db.savedAddress.findMany({ where: { userId: u.id } }),
    db.consent.findUnique({
      where: { userId_digest: { userId: u.id, digest: legal.version } },
    }),
    db.service.findMany({
      where: { providerId: u.id, deletedAt: null },
      include: listing,
    }),
    db.referral.count({ where: { referrerId: u.id } }),
    db.providerCharge.groupBy({
      by: ["providerId", "month"],
      where: ops ? {} : { providerId: u.id },
      _sum: { paise: true },
      _count: true,
      orderBy: { month: "desc" },
    }),
    db.settlement.findMany({
      where: ops ? {} : { providerId: u.id },
      include: { provider: { select: person } },
      orderBy: { createdAt: "desc" },
    }),
    db.booking.groupBy({
      by: ["status"],
      where: ops ? {} : pro ? { providerId: u.id } : { clientId: u.id },
      _count: true,
    }),
    db.booking.aggregate({
      where: {
        ...(ops ? {} : pro ? { providerId: u.id } : { clientId: u.id }),
        status: "COMPLETED",
      },
      _sum: { agreedPaise: true },
    }),
  ]);
  const records = ops ? await administrative(page, q) : null;
  const can = (tab: string) => ops && allowed(u.role, tab);
  const consoleData = records
    ? {
        users: can("Users") ? records.users : [],
        counts: can("Overview") ? records.counts : [],
        logs: can("Audit") ? records.logs : [],
        applications: can("Approvals") ? records.applications : [],
        listings: can("Approvals") ? records.listings : [],
        issues: can("Support") ? records.issues : [],
        reviews: can("Support") ? records.reviews : [],
        demand: can("Coverage")
          ? records.demand.filter(
              (d) => u.role !== "CITY_MANAGER" || d.city === u.city,
            )
          : [],
      }
    : null;
  const owners = ops
    ? await db.user.findMany({
        where: { id: { in: [...new Set(charges.map((c) => c.providerId))] } },
        select: roleView,
      })
    : [];
  const directory = new Map(
    owners.map((o) => [o.id, o.name + " · " + o.phone]),
  );
  const ledger = pro
    ? await db.providerCharge.findMany({
        where: { providerId: u.id },
        select: {
          month: true,
          paise: true,
          createdAt: true,
          booking: { select: { bookingNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      })
    : [];

  return {
    ...base,
    ...(await workshopData(u, d.view)),
    gateway: gatewayEnabled(),
    report: can("Overview") ? await businessStats() : null,
    portfolio:
      can("Commerce") || pro
        ? await db.sale.findMany({
            where: ops
              ? u.role === "MARKETING"
                ? { kind: "AD" }
                : {}
              : { ownerId: u.id },
            orderBy: [{ status: "desc" }, { createdAt: "desc" }],
            take: 100,
          })
        : [],
    work: pro
      ? await db.booking.groupBy({
          by: ["paymentStatus"],
          where: {
            providerId: u.id,
            status: "COMPLETED",
            completedAt: { gte: new Date(month() + "-01T00:00:00+05:30") },
          },
          _sum: { agreedPaise: true },
          _count: true,
        })
      : [],
    consent: !!consent,
    bookings: (staff && !can("Bookings") ? [] : bookings).map(
      ({ otpCode, otpVerified, serviceLatitude, serviceLongitude, ...b }) => ({
        ...b,
        ...(!ops &&
        b.clientId === u.id &&
        ["PENDING", "CANCELLED"].includes(b.status)
          ? { provider: { ...b.provider, phone: "" } }
          : {}),
        ...(!ops &&
        b.providerId === u.id &&
        ["PENDING", "COMPLETED", "CANCELLED"].includes(b.status)
          ? {
              client: { ...b.client, phone: "" },
              serviceAddress: b.service.city + " " + b.pin,
            }
          : {}),
      }),
    ),
    notifications,
    favorites,
    saved,
    owned,
    invites,
    charges: (staff && !can("Revenue") ? [] : charges).map((c) => ({
      ...c,
      provider: directory.get(c.providerId),
    })),
    ledger,
    transfers: staff && !can("Revenue") ? [] : transfers,
    totals: staff && !can("Bookings") ? [] : totals,
    earnings: staff && !can("Bookings") ? 0 : earnings._sum.agreedPaise || 0,
    consoleData,
    period: month(),
  };
}
async function administrative(page: number, q: string) {
  const paging = {
    take: 25,
    skip: page * 24,
    orderBy: { createdAt: "desc" as const },
  };
  const [users, applications, listings, logs, issues, reviews, counts, demand] =
    await Promise.all([
      db.user.findMany({
        ...paging,
        where: q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { phone: { contains: q } },
                { id: q },
              ],
            }
          : {},
        select: { ...roleView, city: true, status: true, role: true },
      }),
      db.providerKyc.findMany({
        ...paging,
        select: {
          provider: {
            select: { ...roleView, bio: true, city: true, experience: true },
          },
          providerId: true,
          verificationStatus: true,
        },
      }),
      db.service.findMany({
        ...paging,
        include: { provider: { select: person } },
      }),
      db.adminLog.findMany({
        ...paging,
        select: {
          action: true,
          createdAt: true,
          targetId: true,
          admin: { select: person },
        },
      }),
      db.dispute.findMany({
        ...paging,
        include: { booking: { select: { bookingNumber: true } } },
      }),
      db.review.findMany(paging),
      db.user.groupBy({ by: ["roleId"], _count: true }),
      db.waitlist.groupBy({ by: ["city", "categoryId"], _count: true }),
    ]);
  return {
    users,
    applications,
    listings,
    logs,
    issues,
    reviews,
    counts,
    demand,
  };
}
