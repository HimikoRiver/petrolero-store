import "server-only";
import { getPrisma } from "@/lib/prisma";
import { stockHoldStatus } from "@/lib/stock-holds";
import type { DemoOrder, DemoPaymentStatus, DemoPaymentProvider } from "@/features/checkout/types";

export async function findDemoOrders(userId: string, take = 50): Promise<DemoOrder[]> {
  const rows = await getPrisma().demoOrder.findMany({
    where: { userId },
    include: { items: true, stockHold: true },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.map(toDemoOrder);
}

export async function findDemoOrder(userId: string, id: string): Promise<DemoOrder | null> {
  const row = await getPrisma().demoOrder.findFirst({
    where: { id, userId },
    include: { items: true, stockHold: true },
  });
  return row ? toDemoOrder(row) : null;
}

function toDemoOrder(row: {
  id: string; reference: string; recipient: string; phone: string;
  city: string; street: string; apartment: string | null;
  postalCode: string | null; note: string | null; subtotalKopecks: number; createdAt: Date;
  testPaymentStatus?: DemoPaymentStatus | null;
  testPaymentProvider?: DemoPaymentProvider | null;
  stockHold?: { expiresAt: Date; releasedAt: Date | null } | null;
  items: { id: string; productId: string; sku: string; title: string; image: string | null;
    quantity: number; unitPriceKopecks: number; lineTotalKopecks: number }[];
}): DemoOrder {
  return {
    id: row.id,
    reference: row.reference,
    recipient: row.recipient,
    phone: row.phone,
    city: row.city,
    street: row.street,
    apartment: row.apartment,
    postalCode: row.postalCode,
    note: row.note,
    subtotalKopecks: row.subtotalKopecks,
    testPaymentStatus: row.testPaymentStatus ?? null,
    testPaymentProvider: row.testPaymentProvider ?? null,
    stockHold: row.stockHold ? {
      status: stockHoldStatus(row.stockHold),
      expiresAt: row.stockHold.expiresAt.toISOString(),
    } : null,
    createdAt: row.createdAt.toISOString(),
    items: row.items.map(({ id, productId, sku, title, image, quantity, unitPriceKopecks, lineTotalKopecks }) =>
      ({ id, productId, sku, title, image, quantity, unitPriceKopecks, lineTotalKopecks }),
    ),
  };
}

export async function findDemoOrderPage(userId: string, requestedPage = 1) {
  return getPrisma().$transaction(async tx => {
    const total = await tx.demoOrder.count({where:{userId}});
    const pages = Math.max(1, Math.ceil(total / 20));
    const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
    const rows = await tx.demoOrder.findMany({where:{userId},include:{items:true,stockHold:true},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*20,take:20});
    return {orders:rows.map(toDemoOrder),page,pages,total};
  }, {isolationLevel:"RepeatableRead"});
}
