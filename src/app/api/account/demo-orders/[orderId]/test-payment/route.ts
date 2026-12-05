import { authAccount, isTrustedWrite, jsonError, readJsonLimited } from "@/lib/account-api";
import { localCheckoutPaymentEnabled } from "@/lib/local-checkout-payment";
import { getPrisma } from "@/lib/prisma";

type Context = { params: Promise<{ orderId: string }> };

export async function POST(request: Request, { params }: Context) {
  if (!localCheckoutPaymentEnabled()) return jsonError("Локальная проверка оплаты недоступна.", 404);
  const auth = await authAccount(request);
  if (!auth.userId) return jsonError("Требуется авторизация.", auth.status);
  if (!isTrustedWrite(request)) return jsonError("Недопустимый источник запроса.", 403);
  const { orderId } = await params;
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(orderId)) return jsonError("Заявка не найдена.", 404);

  let raw: unknown;
  try { raw = await readJsonLimited(request); } catch { return jsonError("Некорректный запрос.", 400); }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return jsonError("Некорректный запрос.", 400);
  const input = raw as Record<string, unknown>;
  if (Object.keys(input).length !== 1 || (input.result !== "SUCCEEDED" && input.result !== "CANCELED")) {
    return jsonError("Укажите результат теста.", 400);
  }
  const outcome = input.result;
  const owner = { id: orderId, userId: auth.userId, testPaymentProvider: "LOCAL" as const };

  const order = await getPrisma().$transaction(async tx => {
    await tx.demoOrder.updateMany({
      where: { ...owner, testPaymentStatus: "PENDING" },
      data: { testPaymentStatus: outcome },
    });
    return tx.demoOrder.findFirst({ where: owner, select: { testPaymentStatus: true } });
  });

  if (!order?.testPaymentStatus) return jsonError("Тестовая оплата не найдена.", 404);
  if (order.testPaymentStatus !== outcome) return jsonError("Тест уже завершён с другим результатом. Обновите заявку.", 409);
  return Response.json({ status: order.testPaymentStatus }, { headers: { "Cache-Control": "no-store" } });
}
