import { workshop, workshopActions } from "@/modules/workshop";
import { gateway } from "@/modules/gateway";
import { allowed, permit } from "@/lib/access";
import { commerce, saleActions } from "@/modules/commerce";
import { device } from "@/modules/push";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  Problem,
  check,
  admin,
  session,
  policies,
  throttle,
} from "@/modules/core";
import { auth, loginActions } from "@/modules/auth";
import { booking, bookingActions } from "@/modules/bookings";
import { dashboard } from "@/modules/dashboard";
import { settlement } from "@/modules/billing";
import { change } from "@/modules/operations";
type Route = { params: Promise<{ module: string }> };
function fail(e: unknown) {
  let message = "Please try again later.",
    status = 500;
  if (e instanceof Problem) {
    message = e.message;
    status = e.status;
  } else if (e instanceof z.ZodError || e instanceof SyntaxError) {
    message = "Check the supplied fields.";
    status = 400;
  } else if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") {
      status = 409;
      message =
        "Duplicate record or occupied slot. Check the details and refresh.";
    } else if (e.code === "P2025") {
      status = 404;
      message = "This record is unavailable.";
    } else if (e.code === "P2034") {
      status = 409;
      message = "Another update is in progress. Refresh and retry.";
    } else console.error(e.code);
  } else console.error(e instanceof Error ? e.name : "unexpected error");
  return NextResponse.json({ error: message }, { status });
}
export async function GET(req: NextRequest, ctx: Route) {
  try {
    const name = (await ctx.params).module;
    if (name === "health") {
      await db.role.count();
      return NextResponse.json({ ok: true });
    }
    check(name === "proof", "Unavailable", 404);
    const u = await session(req.cookies.get("bms")?.value || "");
    check(u && allowed(u.role, "Approvals"));
    const file = await db.providerKyc.findUniqueOrThrow({
      where: { providerId: req.nextUrl.searchParams.get("id") || "-" },
    });
    check(file.proof && file.mime, "Missing file", 404);
    return new Response(new Uint8Array(file.proof), {
      headers: {
        "Content-Type": file.mime,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private,no-store",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: NextRequest, ctx: Route) {
  try {
    check(
      req.headers.get("x-bms") === "1" &&
        req.headers.get("sec-fetch-site") !== "cross-site",
    );
    const name = (await ctx.params).module;
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for await (const chunk of req.body || []) {
      bytes += chunk.length;
      check(bytes <= 1500000, "File too large", 413);
      chunks.push(chunk);
    }
    const d = z
      .record(z.string(), z.string())
      .parse(JSON.parse(Buffer.concat(chunks).toString()));
    const token = req.cookies.get("bms")?.value || "";
    const u = await session(token);
    if (name === "dashboard") return NextResponse.json(await dashboard(d, u));
    if (loginActions.includes(d.action)) {
      check(name === "auth");
      const result = await auth(d, u, token);
      const res = NextResponse.json({ message: result.message });
      if ("token" in result && typeof result.token === "string")
        res.cookies.set("bms", result.token, {
          httpOnly: true,
          secure:
            process.env.COOKIE_SECURE !== "false" &&
            process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: result.age,
        });
      return res;
    }
    check(u, "Please sign in again", 401);
    check(permit(u.role, d.action));
    await throttle("actions:" + u.id, 300);
    if (d.action !== "consent" && !admin(u.role)) {
      const legal = await policies();
      check(
        await db.consent.findUnique({
          where: { userId_digest: { userId: u.id, digest: legal.version } },
        }),
        "Accept the updated terms in Account first.",
        403,
      );
    }
    if (d.action === "enablePush" || d.action === "disablePush")
      return NextResponse.json(await device(d, token));
    if (["checkout", "checkPayment"].includes(d.action))
      return NextResponse.json(await gateway(d, u));
    if (workshopActions.includes(d.action))
      return NextResponse.json(await workshop(d, u));
    if (saleActions.includes(d.action))
      return NextResponse.json(await commerce(d, u));
    if (admin(u.role))
      check(
        ![
          "book",
          "apply",
          "listing",
          "favorite",
          "wait",
          "settle",
          "online",
        ].includes(d.action),
      );
    if (bookingActions.includes(d.action))
      return NextResponse.json(await booking(d, u));
    if (["settle", "approveTransfer", "rejectTransfer"].includes(d.action))
      return NextResponse.json(await settlement(d, u));
    return NextResponse.json(await change(d, u));
  } catch (e) {
    return fail(e);
  }
}
