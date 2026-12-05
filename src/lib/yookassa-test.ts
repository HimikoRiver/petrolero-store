import "server-only";
import { localCheckoutPaymentEnabled } from "@/lib/local-checkout-payment";

type TestCredentials = { shopId: string; secret: string };
type ExpectedPayment = { orderId: string; reference: string; subtotalKopecks: number };
export type VerifiedTestPayment = {
  id: string;
  status: "PENDING" | "SUCCEEDED" | "CANCELED";
  confirmationUrl: string | null;
};

const API = "https://api.yookassa.ru/v3/payments";
const safeId = /^[a-z0-9-]{1,80}$/i;

export function getYooTestCredentials(): TestCredentials | null {
  if (!localCheckoutPaymentEnabled() || process.env.CHECKOUT_TEST_PROVIDER !== "yookassa") return null;
  const shopId = process.env.YOOKASSA_TEST_SHOP_ID?.trim();
  const secret = process.env.YOOKASSA_TEST_SECRET?.trim();
  return shopId && /^\d{1,32}$/.test(shopId) && secret ? { shopId, secret } : null;
}

function rubles(kopecks: number) {
  if (!Number.isSafeInteger(kopecks) || kopecks <= 0) throw new Error("Invalid order amount");
  return Math.floor(kopecks / 100) + "." + String(kopecks % 100).padStart(2, "0");
}

function safeConfirmation(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    const allowed = ["yookassa.ru", "yoomoney.ru"].some(base =>
      url.hostname === base || url.hostname.endsWith("." + base));
    if (url.protocol === "https:" && allowed && !url.username && !url.password && !url.port) return url.href;
  } catch { /* Do not forward malformed links. */ }
  return null;
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function verifyTestPayment(raw: unknown, order: ExpectedPayment, paymentId?: string): VerifiedTestPayment {
  const response = object(raw);
  const amount = object(response.amount);
  const metadata = object(response.metadata);
  const id = response.id;
  if (typeof id !== "string" || !safeId.test(id) || (paymentId && id !== paymentId) ||
      response.test !== true || amount.currency !== "RUB" ||
      amount.value !== rubles(order.subtotalKopecks) || metadata.petrolero_order_id !== order.orderId) {
    throw new Error("Unexpected payment details");
  }

  if (response.status === "succeeded" && response.paid === true) {
    return { id, status: "SUCCEEDED", confirmationUrl: null };
  }
  if (response.status === "canceled") return { id, status: "CANCELED", confirmationUrl: null };
  if (response.status !== "pending" || response.paid !== false) throw new Error("Unexpected test payment status");
  return { id, status: "PENDING", confirmationUrl: safeConfirmation(object(response.confirmation).confirmation_url) };
}

async function send(credentials: TestCredentials, order: ExpectedPayment, paymentId?: string, returnUrl?: string) {
  if (paymentId && !safeId.test(paymentId)) throw new Error("Invalid payment ID");
  const headers = new Headers({
    Authorization: "Basic " + Buffer.from(credentials.shopId + ":" + credentials.secret).toString("base64"),
    Accept: "application/json",
  });
  let body: string | undefined;
  if (!paymentId) {
    if (!returnUrl) throw new Error("Expected payment return URL");
    headers.set("Content-Type", "application/json");
    headers.set("Idempotence-Key", order.orderId);
    body = JSON.stringify({
      amount: { value: rubles(order.subtotalKopecks), currency: "RUB" },
      capture: true,
      confirmation: { type: "redirect", return_url: returnUrl },
      description: ("Тест Petrolero " + order.reference).slice(0, 128),
      metadata: { petrolero_order_id: order.orderId },
    });
  }
  const response = await fetch(paymentId ? API + "/" + paymentId : API, {
    method: paymentId ? "GET" : "POST", headers, body,
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Test provider unavailable");
  return verifyTestPayment(await response.json(), order, paymentId);
}

export function createYooTestPayment(credentials: TestCredentials, order: ExpectedPayment, returnUrl: string) {
  return send(credentials, order, undefined, returnUrl);
}

export function readYooTestPayment(credentials: TestCredentials, order: ExpectedPayment, paymentId: string) {
  return send(credentials, order, paymentId);
}
