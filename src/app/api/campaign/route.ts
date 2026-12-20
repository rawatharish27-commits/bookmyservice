import { db } from "@/lib/db";
export async function POST(req: Request) {
  if (
    req.headers.get("x-bms") !== "1" ||
    req.headers.get("sec-fetch-site") !== "same-origin"
  )
    return new Response(null, { status: 403 });
  const now = new Date();
  const body = await req.json().catch(() => null);
  if (
    typeof body?.id !== "string" ||
    body.id.length > 80 ||
    !["click", "view"].includes(body.metric)
  )
    return new Response(null, { status: 400 });
  await db.sale.updateMany({
    where: {
      id: body.id,
      kind: "AD",
      status: "CONFIRMED",
      starts: { lte: now },
      ends: { gt: now },
    },
    data:
      body.metric === "click"
        ? { clicks: { increment: 1 } }
        : { impressions: { increment: 1 } },
  });
  return new Response(null, { status: 204 });
}
