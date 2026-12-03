import "server-only";
import type { Prisma } from "@/generated/prisma/client";

/** Serialize account collection writes, including the first item in an empty collection. */
export async function lockAccountWrite(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
}
