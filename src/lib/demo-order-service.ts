import "server-only";
import { getPrisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export class OrderConflict extends Error {}

export async function replayDemoOrder(userId: string, idempotencyKey: string, requestHash: string) {
  const saved = await getPrisma().demoOrder.findUnique({
    where: { userId_idempotencyKey: { userId, idempotencyKey } },
    select: { id: true, reference: true, requestHash: true },
  });
  if (!saved) return null;
  if (saved.requestHash !== requestHash) {
    throw new OrderConflict("Эта попытка уже использована для другой заявки. Обновите страницу.");
  }
  return { id: saved.id, reference: saved.reference };
}

export async function saveDemoOrder(data: Prisma.DemoOrderUncheckedCreateInput & {
  idempotencyKey: string; requestHash: string;
}) {
  return getPrisma().$transaction(async tx => {
    // Serialize order submissions per owner: both deduplication and the 100
    // record cap must hold for two tabs submitting at the same instant.
    await tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${data.userId} FOR UPDATE`;
    const saved = await tx.demoOrder.findUnique({
      where: { userId_idempotencyKey: { userId: data.userId, idempotencyKey: data.idempotencyKey } },
      select: { id: true, reference: true, requestHash: true },
    });
    if (saved) {
      if (saved.requestHash !== data.requestHash) throw new OrderConflict("Эта попытка уже использована для другой заявки.");
      return { order: { id: saved.id, reference: saved.reference }, replayed: true };
    }
    if (await tx.demoOrder.count({ where: { userId: data.userId } }) >= 100) {
      throw new OrderConflict("Достигнут лимит сохранённых заявок.");
    }
    const order = await tx.demoOrder.create({ data, select: { id: true, reference: true } });
    return { order, replayed: false };
  });
}
