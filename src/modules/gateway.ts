import { randomUUID } from "node:crypto";
import { db } from "../lib/db";
import { plans, subscription, boost } from "../lib/catalog";
import { lock } from "./billing";
import { Actor, admin, Input, check, notify, text } from "./core";

export function gatewayEnabled() {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}
async function paymentLink(path: string, body?: object) {
  check(gatewayEnabled(), "Payment gateway unavailable", 503);
  const auth = Buffer.from(
    process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET,
  ).toString("base64");
  const result = await fetch(
    "https://api.razorpay.com/v1/payment_links" + path,
    {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Basic " + auth,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    },
  );
  check(
    result.ok,
    "Could not verify with Razorpay. Check the existing order before retrying.",
    502,
  );
  return result.json();
}
export async function gateway(d: Input, u: Actor) {
  check(u.approved && !admin(u.role));
  if (d.action === "checkout") {
    const kind = d.kind;
    check(Object.hasOwn(plans, kind));
    const paise = plans[kind as keyof typeof plans].price;
    const group = subscription.includes(kind) ? subscription : boost;
    const reference_id = randomUUID();
    const pending = {
      ownerId: u.id,
      kind: { in: group },
      OR: [
        { status: "SUBMITTED" },
        { status: "CONFIRMED", ends: { gt: new Date() } },
      ],
    };
    check(
      !(await db.sale.findFirst({ where: pending })),
      "Check your existing order",
      409,
    );
    const link = await paymentLink("", {
      amount: paise,
      currency: "INR",
      accept_partial: false,
      reference_id,
      description: "BookMyService " + kind,
      expire_by: Math.floor(Date.now() / 1000) + 1800,
      notes: { provider: u.id, kind },
    });
    check(
      /^plink_[a-zA-Z0-9]+$/.test(link.id) &&
        link.reference_id === reference_id &&
        /^https:\/\/(rzp\.io|rzp\.io\/|rzp\.com|razorpay\.com)\//.test(
          link.short_url,
        ),
      "Unexpected payment link",
      502,
    );
    await db.$transaction(async (tx) => {
      await lock(tx, u.id);
      check(
        !(await tx.sale.findFirst({ where: pending })),
        "Check your existing order",
        409,
      );
      await tx.sale.create({
        data: {
          ownerId: u.id,
          kind,
          paise,
          reference: link.id,
          label: u.name,
          url: link.short_url,
        },
      });
    });
    return { message: "Payment link ready · नीचे भुगतान लिंक खोलें" };
  }
  return reconcile(text(d.id), u.id);
}
export async function reconcile(id: string, ownerId: string) {
  const row = await db.sale.findFirstOrThrow({
    where: {
      id,
      ownerId,
      status: "SUBMITTED",
      reference: { startsWith: "plink_" },
    },
  });
  check(
    /^plink_[a-zA-Z0-9]+$/.test(row.reference) &&
      Object.hasOwn(plans, row.kind),
  );
  const link = await paymentLink("/" + row.reference);
  check(
    link.id === row.reference &&
      link.notes?.provider === ownerId &&
      link.notes.kind === row.kind &&
      link.currency === "INR" &&
      link.amount === row.paise,
    "Payment details do not match",
    409,
  );
  const paid = link.status === "paid" && link.amount_paid === row.paise;
  check(
    paid ||
      (["cancelled", "expired"].includes(link.status) && !link.amount_paid),
    "Payment not confirmed. Do not pay twice. Check again later.",
    409,
  );
  await db.$transaction(async (tx) => {
    await lock(tx, ownerId);
    const starts = new Date(),
      ends = new Date(
        +starts + plans[row.kind as keyof typeof plans].days * 86400000,
      );
    const status = paid ? "CONFIRMED" : "REJECTED";
    check(
      (
        await tx.sale.updateMany({
          where: { id: row.id, status: "SUBMITTED" },
          data: {
            status,
            verifiedAt: starts,
            verifiedBy: "RAZORPAY",
            ...(paid ? { starts, ends } : {}),
          },
        })
      ).count,
      "Already reviewed",
      409,
    );
    await notify(tx, ownerId, row.kind + " · " + status, row.reference);
  });
  return {};
}
