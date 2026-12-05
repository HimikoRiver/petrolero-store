import { CART_LIMITS } from "@/features/cart/limits";
import { randomUUID, createHash } from "node:crypto";
import { authAccount, field, isTrustedWrite, jsonError, validPhone, readJsonLimited } from "@/lib/account-api";
import { getCatalogProducts } from "@/lib/product-repository";
import { OrderConflict, replayDemoOrder, saveDemoOrder } from "@/lib/demo-order-service";
import { findDemoOrderPage } from "@/lib/demo-orders";
import { localCheckoutPaymentEnabled } from "@/lib/local-checkout-payment";
import { getYooTestCredentials } from "@/lib/yookassa-test";
import { localStockTestEnabled } from "@/lib/local-stock-test";
import { StockConflict } from "@/lib/stock-holds";



export async function GET(request: Request) {
  const auth = await authAccount(request);
  if (!auth.userId) return jsonError("Требуется авторизация.", auth.status);
  return Response.json(await findDemoOrderPage(auth.userId, Number(new URL(request.url).searchParams.get("page") ?? 1)), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const auth = await authAccount(request);
  if (!auth.userId) return jsonError("Требуется авторизация.", auth.status);
  if (!isTrustedWrite(request)) return jsonError("Недопустимый источник запроса.", 403);

  let raw: unknown;
  try { raw = await readJsonLimited(request); } catch { return jsonError("Некорректный запрос.", 400); }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return jsonError("Некорректный запрос.", 400);
  }
  const body = raw as Record<string, unknown>;
  if (body.ownerId !== auth.userId) return jsonError("Аккаунт изменился. Обновите страницу.", 409);
  const idempotencyKey = body.idempotencyKey;
  if (typeof idempotencyKey !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(idempotencyKey)) return jsonError("Не указан ключ заявки.", 400);
  const reserveStock = localStockTestEnabled();
  const expected = body.expectedSubtotalKopecks;
  if (reserveStock && expected === undefined) return jsonError("Подтвердите сумму тестовой заявки.", 400);
  if (expected !== undefined && (!Number.isSafeInteger(expected) || (expected as number) < 0 || (expected as number) > 1_000_000_000)) {
    return jsonError("Некорректная сумма корзины.", 400);
  }
  if (body.testPayment !== undefined && body.testPayment !== true) return jsonError("Некорректный режим оплаты.", 400);
  if (body.testPayment === true && !localCheckoutPaymentEnabled()) return jsonError("Локальная проверка оплаты недоступна.", 409);
  if (body.testPayment === true && process.env.CHECKOUT_TEST_PROVIDER === "yookassa" && !getYooTestCredentials()) {
    return jsonError("Тестовый магазин ЮKassa не настроен.", 503);
  }
  const requestHash = createHash("sha256").update(JSON.stringify({recipient: body.recipient, phone: body.phone, city: body.city, street: body.street, apartment: body.apartment, postalCode: body.postalCode, note: body.note, lines: body.lines, expectedSubtotalKopecks: expected, testPayment: body.testPayment, reserveStock: reserveStock || undefined})).digest("hex");
  try {
    const saved = await replayDemoOrder(auth.userId, idempotencyKey, requestHash);
    if (saved) return Response.json({order: saved}, {headers: {"Cache-Control": "no-store"}});
  } catch (error) { if (error instanceof OrderConflict) return jsonError(error.message, 409); throw error; }
  const recipient = field(body.recipient, 100);
  const phone = field(body.phone, 32);
  const city = field(body.city, 120);
  const street = field(body.street, 180);
  const apartment = field(body.apartment ?? "", 50);
  const postalCode = field(body.postalCode ?? "", 16);
  const note = field(body.note ?? "", 500);
  if (!recipient || !phone || !validPhone(phone) || !city || !street ||
      apartment === null || postalCode === null || note === null ||
      (postalCode && !/^[\dA-Za-z \-]{3,16}$/.test(postalCode))) {
    return jsonError("Проверьте контактные данные и адрес.", 400);
  }

  const lines = body.lines;
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > CART_LIMITS.lines) {
    return jsonError("Корзина должна содержать от 1 до 30 позиций.", 400);
  }
  const productMap = new Map((await getCatalogProducts()).map((product) => [product.id, product]));
  const unique = new Set<string>();
  let itemsTotal = 0;
  let unitCount = 0;
  const items: {
    id: string; productId: string; sku: string; title: string; image: string | null;
    quantity: number; unitPriceKopecks: number; lineTotalKopecks: number;
  }[] = [];

  for (const item of lines) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return jsonError("Некорректная позиция корзины.", 400);
    }
    const { id, quantity } = item as Record<string, unknown>;
    if (typeof id !== "string" || !Number.isInteger(quantity) ||
        (quantity as number) < 1 || (quantity as number) > CART_LIMITS.perProduct || unique.has(id)) {
      return jsonError("Проверьте количество и уникальность товаров.", 400);
    }
    const product = productMap.get(id);
    if (!product || product.priceKopecks === null || !Number.isInteger(product.priceKopecks) ||
        product.priceKopecks < 0) {
      return jsonError("Один из товаров недоступен.", 400);
    }
    if (!product.isDemo && (quantity as number) > product.stockQuantity) {
      return jsonError("Недостаточно доступного товара. Проверьте количество в корзине.", reserveStock ? 409 : 400);
    }
    unique.add(id);
    unitCount += quantity as number;
    const lineTotalKopecks = product.priceKopecks * (quantity as number);
    itemsTotal += lineTotalKopecks;
    if (!Number.isSafeInteger(itemsTotal) || itemsTotal > 1_000_000_000 || unitCount > CART_LIMITS.units) {
      return jsonError("Превышен допустимый объём корзины.", 400);
    }
    items.push({
      id: randomUUID(),
      productId: id,
      sku: product.sku,
      title: product.title,
      image: product.image,
      quantity: quantity as number,
      unitPriceKopecks: product.priceKopecks,
      lineTotalKopecks,
    });
  }

  if (expected !== undefined && expected !== itemsTotal) {
    return jsonError("Цена товаров изменилась. Проверьте обновлённую сумму и отправьте заявку ещё раз.", 409);
  }
  if (body.testPayment === true && (expected === undefined || itemsTotal <= 0)) {
    return jsonError("Для тестовой оплаты подтвердите положительную сумму корзины.", 400);
  }

  const id = randomUUID();
  try {
    const result = await saveDemoOrder({
      id, reference: "PTR-" + id.toUpperCase(), userId: auth.userId,
      idempotencyKey, requestHash, recipient, phone, city, street,
      apartment: apartment || null, postalCode: postalCode || null, note: note || null,
      subtotalKopecks: itemsTotal, items: {create: items},
      ...(body.testPayment === true ? {
        testPaymentStatus: "PENDING" as const,
        testPaymentProvider: getYooTestCredentials() ? "YOOKASSA_TEST" as const : "LOCAL" as const,
      } : {}),
    }, reserveStock ? items : undefined);
    return Response.json({order: result.order}, {status: result.replayed ? 200 : 201, headers: {"Cache-Control": "no-store"}});
  } catch (error) { if (error instanceof OrderConflict || error instanceof StockConflict) return jsonError(error.message, 409); throw error; }
}
