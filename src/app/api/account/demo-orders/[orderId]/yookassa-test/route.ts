import { authAccount, isTrustedWrite, jsonError, readJsonLimited } from "@/lib/account-api";
import { getPrisma } from "@/lib/prisma";
import { createYooTestPayment, getYooTestCredentials, readYooTestPayment } from "@/lib/yookassa-test";

type Context = { params: Promise<{ orderId: string }> };
const DAY_BUFFER_MS = 23 * 60 * 60 * 1000;

export async function POST(request: Request, { params }: Context) {
  const credentials = getYooTestCredentials();
  if (!credentials) return jsonError("Тестовый магазин ЮKassa не настроен.", 404);
  const auth = await authAccount(request);
  if (!auth.userId) return jsonError("Требуется авторизация.", auth.status);
  if (!isTrustedWrite(request)) return jsonError("Недопустимый источник запроса.", 403);
  const { orderId } = await params;
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(orderId)) return jsonError("Заявка не найдена.", 404);

  let raw: unknown;
  try { raw = await readJsonLimited(request); } catch { return jsonError("Некорректный запрос.", 400); }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return jsonError("Некорректный запрос.", 400);
  const input = raw as Record<string, unknown>;
  if (Object.keys(input).length !== 1 || (input.action !== "start" && input.action !== "check")) {
    return jsonError("Неизвестное действие.", 400);
  }

  const db = getPrisma();
  const owner = { id: orderId, userId: auth.userId, testPaymentProvider: "YOOKASSA_TEST" as const };
  const select = {
    reference: true, subtotalKopecks: true, testPaymentStatus: true,
    testProviderStartedAt: true, testProviderPaymentId: true,
  } as const;
  const ok = (status: "PENDING" | "SUCCEEDED" | "CANCELED", confirmationUrl: string | null = null) =>
    Response.json({ status, confirmationUrl }, { headers: { "Cache-Control": "no-store" } });

  let order = await db.demoOrder.findFirst({ where: owner, select });
  if (!order?.testPaymentStatus) return jsonError("Тестовая оплата не найдена.", 404);
  if (order.testPaymentStatus !== "PENDING") return ok(order.testPaymentStatus);
  if (input.action === "check" && !order.testProviderPaymentId) return ok("PENDING");

  if (!order.testProviderPaymentId && !order.testProviderStartedAt) {
    await db.demoOrder.updateMany({
      where: { ...owner, testPaymentStatus: "PENDING", testProviderPaymentId: null, testProviderStartedAt: null },
      data: { testProviderStartedAt: new Date() },
    });
    order = await db.demoOrder.findFirst({ where: owner, select });
    if (!order?.testPaymentStatus) return jsonError("Тестовая оплата не найдена.", 404);
    if (order.testPaymentStatus !== "PENDING") return ok(order.testPaymentStatus);
  }
  if (!order.testProviderPaymentId && (!order.testProviderStartedAt ||
      Date.now() - order.testProviderStartedAt.getTime() >= DAY_BUFFER_MS)) {
    return jsonError("Попытка устарела. Создайте новую тестовую заявку.", 409);
  }

  const snapshot = { orderId, reference: order.reference, subtotalKopecks: order.subtotalKopecks };
  try {
    const result = order.testProviderPaymentId
      ? await readYooTestPayment(credentials, snapshot, order.testProviderPaymentId)
      : await createYooTestPayment(credentials, snapshot, new URL(
        "/account/orders/" + encodeURIComponent(orderId), process.env.BETTER_AUTH_URL,
      ).href);
    const saved = await db.demoOrder.updateMany({
      where: {
        ...owner, testPaymentStatus: "PENDING",
        OR: [{ testProviderPaymentId: null }, { testProviderPaymentId: result.id }],
      },
      data: { testProviderPaymentId: result.id, testPaymentStatus: result.status },
    });
    if (saved.count !== 1) {
      const latest = await db.demoOrder.findFirst({ where: owner, select });
      if (latest?.testProviderPaymentId !== result.id || !latest.testPaymentStatus) {
        return jsonError("Не удалось сверить тестовый платёж.", 409);
      }
      return ok(latest.testPaymentStatus);
    }
    return ok(result.status, input.action === "start" ? result.confirmationUrl : null);
  } catch {
    // Do not include credentials, provider payloads, or customer data in logs.
    console.error("Petrolero: could not verify YooKassa test payment");
    return jsonError("Не удалось подтвердить тестовый платёж в ЮKassa. Проверьте настройки и повторите.", 502);
  }
}
