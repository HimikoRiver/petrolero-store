import "server-only";
import { Prisma } from "@/generated/prisma/client";

const HOLD_MS = 15 * 60 * 1000;

type HoldingsReader = Pick<Prisma.TransactionClient, "demoStockHoldLine">;
export type StockRequest = { productId: string; quantity: number; unitPriceKopecks: number };

export class StockConflict extends Error {}

export async function activeReservedQuantities(db: HoldingsReader, ids: string[], at = new Date()) {
  if (!ids.length) return new Map<string, number>();
  const rows = await db.demoStockHoldLine.groupBy({
    by: ["productId"],
    where: {
      productId: { in: ids },
      hold: { releasedAt: null, expiresAt: { gt: at } },
    },
    _sum: { quantity: true },
  });
  return new Map(rows.map(row => [row.productId, row._sum.quantity ?? 0]));
}

export async function prepareDemoStockHold(tx: Prisma.TransactionClient, requested: readonly StockRequest[]) {
  const ids = [...new Set(requested.map(item => item.productId))].sort();
  if (!ids.length || ids.length !== requested.length ||
      requested.some(item => !Number.isSafeInteger(item.quantity) || item.quantity <= 0)) {
    throw new StockConflict("Проверьте состав корзины.");
  }

  // Every checkout locks the same product rows in the same order. Check
  // availability in a separate READ COMMITTED statement once the locks are held.
  await tx.$queryRaw`SELECT "id" FROM "product" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`;
  const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT (clock_timestamp() AT TIME ZONE 'UTC') AS "now"`;
  const products = await tx.product.findMany({
    where: { id: { in: ids }, published: true, archivedAt: null },
    select: { id: true, priceKopecks: true, stockQuantity: true },
  });
  const byId = new Map(products.map(product => [product.id, product]));
  const reserved = await activeReservedQuantities(tx, ids, now);

  for (const item of requested) {
    const product = byId.get(item.productId);
    if (!product || product.priceKopecks !== item.unitPriceKopecks) {
      throw new StockConflict("Цена или доступность товара изменилась. Проверьте корзину.");
    }
    if (item.quantity > Math.max(0, product.stockQuantity - (reserved.get(item.productId) ?? 0))) {
      throw new StockConflict("Часть товаров уже зарезервирована. Проверьте доступное количество.");
    }
  }

  return {
    createdAt: now,
    expiresAt: new Date(now.getTime() + HOLD_MS),
    lines: { create: requested.map(({ productId, quantity }) => ({ productId, quantity })) },
  };
}

export function stockHoldStatus(hold: { expiresAt: Date; releasedAt: Date | null }, now = new Date()) {
  if (hold.releasedAt) return "RELEASED" as const;
  return hold.expiresAt > now ? "ACTIVE" as const : "EXPIRED" as const;
}
