import { PrismaClient } from "@prisma/client";
const app = globalThis as typeof globalThis & { db?: PrismaClient };
export const db = (app.db ??= new PrismaClient());
