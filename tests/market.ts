import { createHmac } from "node:crypto";
import { POST as webhook } from "../src/app/api/razorpay/route";
import { workshop, maintain } from "../src/modules/workshop";
import { gateway } from "../src/modules/gateway";
import { permit } from "../src/lib/access";
import { commerce } from "../src/modules/commerce";
import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { day, month, fee } from "../src/lib/catalog";
import { booking } from "../src/modules/bookings";
import { session, policies, Actor } from "../src/modules/core";
import { change } from "../src/modules/operations";
import { auth } from "../src/modules/auth";
import { dashboard } from "../src/modules/dashboard";
import { accrue, settlement } from "../src/modules/billing";
import { randomUUID } from "node:crypto";

test("cap, zero activity, IST month boundary", () => {
  assert.deepEqual(
    [0, 1, 14, 15, 16, 200].map(fee),
    [0, 1000, 14000, 14900, 14900, 14900],
  );
  assert.equal(month(new Date("2026-01-31T18:29:59Z")), "2026-01");
  assert.equal(month(new Date("2026-01-31T18:30:00Z")), "2026-02");
});
test(
  "PostgreSQL marketplace lifecycle and billing",
  { skip: !process.env.DATABASE_URL?.split("?")[0].endsWith("/bms_test") },
  async (t) => {
    t.after(() => db.$disconnect());
    const version = (await policies()).version;
    const suffix = String(Date.now()).slice(-7);
    async function register(n: number) {
      const phone = "9" + String(n).padStart(2, "0") + suffix;
      const result = await auth(
        {
          action: "register",
          phone,
          name: "Test user",
          city: "Palwal",
          password: "test1234",
          confirm: "test1234",
          version,
          agree: "on",
        },
        null,
        "",
      );
      const actor = await session(result.token!);
      assert(actor);
      return actor;
    }
    const root = await auth(
      {
        action: "login",
        login: process.env.ADMIN_EMAIL!,
        password: process.env.ADMIN_PASSWORD!,
      },
      null,
      "",
    );
    const owner = (await session(root.token!))!;
    const p = await register(1),
      c = await register(2),
      stranger = await register(3);
    const categoryId = String((await db.serviceCategory.findFirstOrThrow()).id);
    const listing = {
      action: "listing",
      title: "Local repairs",
      city: "Palwal",
      categoryId,
      price: "450",
      description: "Home service",
      start: "09:00",
      end: "19:00",
      day0: "on",
      day1: "on",
      day2: "on",
      day3: "on",
      day4: "on",
      day5: "on",
      day6: "on",
    };
    await assert.rejects(change(listing, p));
    await change(
      {
        action: "apply",
        years: "4",
        bio: "Repairs and servicing",
        proof: "data:image/jpeg;base64," + "a".repeat(60),
      },
      p,
    );
    await assert.rejects(change({ action: "verify", id: p.id }, stranger));
    await change({ action: "verify", id: p.id }, owner);
    const pro: Actor = { ...p, approved: true, role: "PROVIDER" };
    await change(listing, pro);
    const service = await db.service.findFirstOrThrow({
      where: { providerId: p.id },
    });
    await change({ action: "publish", id: service.id }, owner);
    const request = {
      action: "book",
      id: service.id,
      date: day(2),
      time: "11:00",
      pin: "121102",
      paise: "45000",
      address: "Testing Street",
    };
    await assert.rejects(booking({ ...request, paise: "1" }, c));
    const results = await Promise.allSettled([
      booking(request, c),
      booking(request, c),
    ]);
    assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
    const b = await db.booking.findFirstOrThrow({
      where: { providerId: p.id },
    });
    const step = (arg: string, revision: number, actor: Actor, values = {}) =>
      booking(
        { action: arg, id: b.id, revision: String(revision), ...values },
        actor,
      );
    await assert.rejects(step("next", 0, stranger));
    await step("quote", 0, pro, { reason: "Additional part", price: "500" });
    await assert.rejects(step("next", 1, pro));
    await step("approvePrice", 1, c);
    for (let i = 2; i <= 4; i++) await step("next", i, pro);
    await assert.rejects(step("next", 5, pro));
    await db.booking.update({
      where: { id: b.id },
      data: { scheduledDate: day(-1) },
    });
    await step("next", 5, pro);
    await step("next", 6, pro);
    await assert.rejects(step("next", 7, pro));
    assert.equal(
      await db.providerCharge.count({ where: { providerId: p.id } }),
      0,
    );
    await step("next", 7, c);
    await assert.rejects(step("next", 7, c));
    await step("received", 8, pro, { method: "UPI" });
    await step("review", 9, c, { rating: "5" });
    assert.equal(
      (await db.invoice.findFirstOrThrow({ where: { bookingId: b.id } }))
        .totalAmount,
      500,
    );
    const clients = await Promise.all(
      Array.from({ length: 16 }, (_, n) =>
        db.user.create({
          data: {
            name: "Sample",
            phone: "8" + String(n).padStart(2, "0") + suffix,
            roleId: 1,
            passwordHash: "disabled",
          },
        }),
      ),
    );
    async function simulate(clientId: string, date: Date) {
      return db.$transaction(async (tx) => {
        const job = await tx.booking.create({
          data: {
            clientId,
            serviceId: service.id,
            providerId: p.id,
            bookingNumber: randomUUID(),
            scheduledDate: day(),
            scheduledTime: "09:00",
            basePrice: 500,
            finalPrice: 500,
            status: "COMPLETED",
            serviceAddress: "Testing Street",
          },
        });
        await accrue(tx, job, date);
      });
    }
    await simulate(c.id, new Date());
    await Promise.all(clients.map((v) => simulate(v.id, new Date())));
    const where = { providerId: p.id, month: month() };
    const charges = await db.providerCharge.findMany({ where });
    assert.equal(charges.length, 17);
    assert.equal(
      charges.reduce((sum, r) => sum + r.paise, 0),
      12000,
    );
    assert.equal(charges.filter((r) => r.paise === 900).length, 0);
    await simulate(c.id, new Date("2022-05-02"));
    const reference = "UTR" + suffix;
    await settlement(
      { action: "settle", reference, month: month(), paise: "12000" },
      pro,
    );
    const transfer = await db.settlement.findUniqueOrThrow({
      where: { reference },
    });
    await assert.rejects(
      settlement({ action: "approveTransfer", id: transfer.id }, pro),
    );
    await settlement({ action: "approveTransfer", id: transfer.id }, owner);
    await assert.rejects(
      settlement({ action: "approveTransfer", id: transfer.id }, owner),
    );
    assert(!("bookings" in (await dashboard({}, null))));
    assert.equal(charges.filter((x) => x.paise === 0).length, 5);
    const prev = process.env.PLATFORM_UPI;
    try {
      process.env.PLATFORM_UPI = "qa@example";
      const order = {
        action: "buy",
        kind: "GROWTH",
        reference: "BUY" + suffix,
      };
      await assert.rejects(commerce(order, c));
      await assert.rejects(commerce({ ...order, reference }, pro));
      await commerce(order, pro);
      await assert.rejects(
        commerce({ ...order, reference: "NEW" + suffix }, pro),
      );
      const row = await db.sale.findUniqueOrThrow({
        where: { reference: order.reference },
      });
      const grant = { action: "confirmSale", id: row.id };
      assert.equal(row.paise, 14900);
      await assert.rejects(commerce(grant, pro));
      await commerce(grant, owner);
      await assert.rejects(commerce(grant, owner));
      await simulate(stranger.id, new Date());
      assert.equal(
        (
          await db.providerCharge.findFirstOrThrow({
            where: { ...where, clientId: stranger.id },
          })
        ).paise,
        0,
      );
      const ad = {
        action: "record",
        kind: "AD",
        amount: "499",
        reference: "ADVERT" + suffix,
        label: "Local shop",
        city: "Hodal",
        start: day(),
        end: day(3),
        url: "https://example.org",
      };
      await assert.rejects(commerce(ad, pro));
      await commerce(ad, owner);
      const report = await dashboard({ view: "Admin" }, owner);
      assert(
        "report" in report &&
          report.report &&
          report.report.monthly >= 14900 + 49900 + 12000,
      );
      const denied = await dashboard({ view: "Admin" }, stranger);
      assert("report" in denied && !denied.report && !denied.consoleData);
      const reviewer = { ...stranger, role: "VERIFICATION" };
      const limited = await dashboard({ view: "Admin" }, reviewer);
      assert(
        "bookings" in limited &&
          !limited.report &&
          !limited.portfolio.length &&
          !limited.transfers.length &&
          !limited.bookings.length &&
          !limited.consoleData?.users.length,
      );
      assert(
        !permit("SUPPORT", "confirmSale") &&
          !permit("FINANCE", "publish") &&
          permit("VERIFICATION", "publish"),
      );
      await assert.rejects(change({ action: "area", id: "invalid" }, reviewer));
      const make = {
        action: "offerAMC",
        id: b.id,
        price: "1000",
        visits: "2",
        terms: "Two visits. No parts.",
        agree: "on",
      };
      await workshop(make, pro);
      await assert.rejects(workshop(make, pro));
      const plan = await db.agreement.findFirstOrThrow({
        where: { sourceId: b.id },
      });
      const approval = { action: "acceptAMC", id: plan.id };
      await assert.rejects(workshop(approval, stranger));
      await workshop(approval, c);
      await workshop({ action: "activateAMC", id: plan.id }, pro);
      const collect = {
        action: "collectAMC",
        id: plan.id,
        reference: "AMC" + suffix,
      };
      await assert.rejects(workshop(collect, pro));
      await workshop(collect, owner);
      await assert.rejects(workshop(collect, owner));
      assert.equal(
        (
          await db.sale.findUniqueOrThrow({
            where: { reference: collect.reference },
          })
        ).paise,
        15000,
      );
      await maintain();
      const visit = {
        action: "book",
        agreement: plan.id,
        date: day(3),
        time: "11:00",
      };
      await assert.rejects(booking(visit, stranger));
      await booking(visit, c);
      await assert.rejects(booking({ ...visit, date: day(4) }, c));
      const job = await db.booking.findFirstOrThrow({
        where: { agreementId: plan.id },
      });
      assert.equal(job.agreedPaise, 0);
      await booking({ action: "next", id: job.id, revision: "0" }, pro);
      const employee = {
        action: "addCrew",
        name: "Test employee",
        phone: "9234567890",
      };
      await assert.rejects(workshop(employee, pro));
      await db.sale.update({
        where: { id: row.id },
        data: { kind: "BUSINESS" },
      });
      await workshop(employee, pro);
      const person = await db.crew.findFirstOrThrow({
        where: { ownerId: pro.id },
      });
      await workshop(
        { action: "attendance", id: person.id, present: "yes" },
        pro,
      );
      await workshop({ action: "assign", id: person.id, job: job.id }, pro);
      await assert.rejects(
        workshop({ action: "toggleCrew", id: person.id }, pro),
      );
      await booking(
        {
          action: "cancel",
          id: job.id,
          reason: "Test cancellation",
          revision: "2",
        },
        c,
      );
      await booking({ ...visit, date: day(4) }, c);
      await workshop(
        { action: "part", name: "Filter", sku: "F1", cost: "50", minimum: "1" },
        pro,
      );
      const part = await db.part.findFirstOrThrow({
        where: { ownerId: pro.id },
      });
      const movement = {
        action: "stock",
        quantity: "2",
        note: "Test receipt",
        id: part.id,
        direction: "in",
      };
      await workshop(movement, pro);
      const attempts = await Promise.allSettled(
        [1, 2].map(() =>
          workshop(
            { ...movement, direction: "out", job: b.bookingNumber },
            pro,
          ),
        ),
      );
      assert.equal(attempts.filter((x) => x.status === "fulfilled").length, 1);
      assert.equal(
        (await db.part.findUniqueOrThrow({ where: { id: part.id } })).available,
        0,
      );
      const saveFetch = global.fetch;
      const keys = [
        process.env.RAZORPAY_KEY_ID,
        process.env.RAZORPAY_KEY_SECRET,
      ];
      try {
        process.env.RAZORPAY_KEY_ID = "test";
        process.env.RAZORPAY_KEY_SECRET = "test";
        const id = "plink_" + suffix;
        let value = 1;
        global.fetch = async (_url, opts) =>
          Response.json({
            id,
            reference_id: opts?.body
              ? JSON.parse(String(opts.body)).reference_id
              : undefined,
            short_url: "https://rzp.io/demo",
            currency: "INR",
            notes: { provider: pro.id, kind: "DAY" },
            amount: 1900,
            amount_paid: value,
            status: "paid",
          });
        await gateway({ action: "checkout", kind: "DAY" }, pro);
        const item = await db.sale.findUniqueOrThrow({
          where: { reference: id },
        });
        const confirm = { action: "checkPayment", id: item.id };
        await assert.rejects(gateway(confirm, pro));
        await assert.rejects(
          commerce({ action: "confirmSale", id: item.id }, owner),
        );
        value = 1900;
        const secret = randomUUID();
        const previous = process.env.RAZORPAY_WEBHOOK_SECRET;
        try {
          process.env.RAZORPAY_WEBHOOK_SECRET = secret;
          const body = JSON.stringify({
            event: "payment_link.paid",
            payload: { payment_link: { entity: { id } } },
          });
          const post = (key: string) =>
            webhook(
              new Request("https://example.invalid/api/razorpay", {
                method: "POST",
                body,
                headers: {
                  "x-razorpay-signature": createHmac("sha256", key)
                    .update(body)
                    .digest("hex"),
                },
              }),
            );
          assert.equal((await post("wrong")).status, 401);
          assert.equal((await post(secret)).status, 204);
          assert.equal((await post(secret)).status, 204);
          assert.equal(
            (await db.sale.findUniqueOrThrow({ where: { id: item.id } }))
              .status,
            "CONFIRMED",
          );
        } finally {
          if (previous) process.env.RAZORPAY_WEBHOOK_SECRET = previous;
          else delete process.env.RAZORPAY_WEBHOOK_SECRET;
        }
        await assert.rejects(gateway(confirm, pro));
      } finally {
        global.fetch = saveFetch;
        ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"].forEach((k, i) => {
          if (keys[i]) process.env[k] = keys[i];
          else delete process.env[k];
        });
      }
    } finally {
      if (prev === undefined) delete process.env.PLATFORM_UPI;
      else process.env.PLATFORM_UPI = prev;
    }

    await change({ action: "block", id: c.id }, owner);
    await assert.rejects(
      auth({ action: "login", login: c.phone, password: "test1234" }, null, ""),
    );
  },
);

test(
  "Auto match respects PIN, price, availability and prevents a second timeout loop",
  { skip: !process.env.DATABASE_URL?.split("?")[0].endsWith("/bms_test") },
  async () => {
    const { sweep } = await import("../src/modules/dispatch");
    const key = String(Date.now()).slice(-7);
    const users = await Promise.all(
      [1, 2, 3].map((i) =>
        db.user.create({
          data: {
            phone: "77" + i + key,
            name: "Test",
            passwordHash: "disabled",
            status: "ACTIVE",
            roleId: 1,
            providerKyc: {
              create: {
                verificationStatus: "APPROVED",
                documentType: "SAMPLE",
                documentNumber: "",
                selfieUrl: "",
                documentFrontUrl: "",
              },
            },
          },
        }),
      ),
    );
    const category = await db.serviceCategory.create({
      data: { name: "Test " + key, slug: "test-" + key },
    });
    const date = day(3);
    const [one, two] = await Promise.all(
      users.slice(1).map((u) =>
        db.service.create({
          data: {
            providerId: u.id,
            categoryId: category.id,
            city: "Hodal",
            pins: ["121106"],
            isApproved: true,
            isActive: true,
            basePrice: 250,
            pricePaise: 25000,
            title: "Test",
            description: "Test",
            availability: {
              create: {
                dayOfWeek: new Date(date).getUTCDay(),
                startTime: "09:00",
                endTime: "19:00",
              },
            },
          },
        }),
      ),
    );
    const b = await db.booking.create({
      data: {
        clientId: users[0].id,
        providerId: one.providerId,
        serviceId: one.id,
        scheduledDate: date,
        scheduledTime: "11:00",
        serviceAddress: "Test",
        pin: "121106",
        bookingType: "AUTO",
        bookingNumber: randomUUID(),
        basePrice: 250,
        finalPrice: 250,
        agreedPaise: 25000,
        updatedAt: new Date(0),
      },
    });
    await sweep();
    assert.equal(
      (await db.booking.findUniqueOrThrow({ where: { id: b.id } })).providerId,
      two.providerId,
    );
    await db.booking.update({
      where: { id: b.id },
      data: { updatedAt: new Date(0) },
    });
    await sweep();
    const last = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    assert.equal(last.providerId, two.providerId);
    assert.equal(last.bookingType, "NORMAL");
  },
);
