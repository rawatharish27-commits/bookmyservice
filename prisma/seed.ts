import { departments } from "../src/lib/access";
import { PrismaClient } from "@prisma/client";
import { catalog, cities, state, policies } from "../src/lib/catalog";
import { hashPassword } from "../src/lib/password";
const db = new PrismaClient();
async function main() {
  for (const name of [
    "CLIENT",
    "PROVIDER",
    "ADMIN",
    "SUPER_ADMIN",
    ...Object.keys(departments),
  ])
    await db.role.upsert({ where: { name }, create: { name }, update: {} });
  for (const city of cities)
    await db.serviceArea.upsert({
      where: { city_pincode: { city, pincode: "*" } },
      create: { city, pincode: "*", state: state(city), isActive: true },
      update: {},
    });
  for (const [slug, name] of Object.entries(catalog))
    await db.serviceCategory.upsert({
      where: { slug },
      create: { slug, name },
      update: {},
    });
  for (const [pageType, content] of Object.entries(policies))
    await db.legalPage.upsert({
      where: { pageType },
      create: {
        pageType,
        title: pageType,
        content,
        version: "1",
        effectiveDate: new Date().toISOString().slice(0, 10),
      },
      update: {},
    });
  if (
    !(await db.user.findFirst({ where: { role: { name: "SUPER_ADMIN" } } }))
  ) {
    const { ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD } = process.env;
    if (
      !ADMIN_EMAIL?.includes("@") ||
      !ADMIN_PHONE?.match(/^[6-9]\d{9}$/) ||
      !ADMIN_PASSWORD ||
      ADMIN_PASSWORD.length < 8 ||
      ADMIN_PASSWORD.length > 128
    )
      throw Error(
        "Set ADMIN_EMAIL, ADMIN_PHONE and ADMIN_PASSWORD (8–128 characters)",
      );
    await db.user.create({
      data: {
        email: ADMIN_EMAIL.trim().toLowerCase(),
        phone: ADMIN_PHONE,
        name: "Platform owner",
        role: { connect: { name: "SUPER_ADMIN" } },
        status: "ACTIVE",
        passwordHash: await hashPassword(ADMIN_PASSWORD),
      },
    });
  }
}
main().finally(() => db.$disconnect());
