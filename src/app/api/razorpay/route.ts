import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { reconcile } from "@/modules/gateway";
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const signature = req.headers.get("x-razorpay-signature") || "";
  if (!/^[a-f\d]{64}$/i.test(signature) || !req.body)
    return new Response(null, { status: 401 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req.body) {
    size += chunk.length;
    if (size > 262144) return new Response(null, { status: 413 });
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks);
  if (
    !timingSafeEqual(
      createHmac("sha256", secret).update(raw).digest(),
      Buffer.from(signature, "hex"),
    )
  )
    return new Response(null, { status: 401 });
  let event;
  try {
    event = JSON.parse(raw.toString());
  } catch {
    return new Response(null, { status: 400 });
  }
  const reference = event?.payload?.payment_link?.entity?.id;
  if (
    [
      "payment_link.paid",
      "payment_link.expired",
      "payment_link.cancelled",
    ].includes(event?.event) &&
    typeof reference === "string" &&
    /^plink_[a-zA-Z0-9]+$/.test(reference)
  ) {
    const row = await db.sale.findUnique({ where: { reference } });
    if (row?.status === "SUBMITTED") {
      try {
        await reconcile(row.id, row.ownerId);
      } catch {
        return new Response(null, { status: 503 });
      }
    }
  }
  return new Response(null, { status: 204 });
}
