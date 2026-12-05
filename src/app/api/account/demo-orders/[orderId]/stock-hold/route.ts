import { authAccount, isTrustedWrite, jsonError } from "@/lib/account-api";
import { localStockTestEnabled } from "@/lib/local-stock-test";
import { getPrisma } from "@/lib/prisma";
import { stockHoldStatus } from "@/lib/stock-holds";

type Context = { params: Promise<{ orderId: string }> };

export async function POST(request: Request, { params }: Context) {
  if (!localStockTestEnabled()) return jsonError("Локальная проверка резерва недоступна.", 404);
  const auth = await authAccount(request);
  if (!auth.userId) return jsonError("Требуется авторизация.", auth.status);
  if (!isTrustedWrite(request)) return jsonError("Недопустимый источник запроса.", 403);
  const { orderId } = await params;
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(orderId)) return jsonError("Резерв не найден.", 404);

  const now = new Date();
  const owner = { orderId, order: { userId: auth.userId } };
  const hold = await getPrisma().$transaction(async tx => {
    await tx.demoStockHold.updateMany({
      where: { ...owner, releasedAt: null, expiresAt: { gt: now } },
      data: { releasedAt: now },
    });
    return tx.demoStockHold.findFirst({
      where: owner,
      select: { expiresAt: true, releasedAt: true },
    });
  });
  if (!hold) return jsonError("Резерв не найден.", 404);
  return Response.json({ status: stockHoldStatus(hold, now) }, { headers: { "Cache-Control": "no-store" } });
}
