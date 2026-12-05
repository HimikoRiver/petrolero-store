// Run only against an isolated demo database, local app and local Mailpit.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

function loopbackOrigin(value) {
  const url = new URL(value);
  assert.ok(["http:", "https:"].includes(url.protocol) &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
  "Payment tests must only target loopback");
  return url.origin;
}
const origin = loopbackOrigin(process.env.BETTER_AUTH_URL || "http://127.0.0.1:3000");
const mailpit = loopbackOrigin(process.env.MAILPIT_URL || "http://127.0.0.1:8025");
const password = "Local-Checkout-Test-2026!";
const orders = "/api/account/demo-orders";
const product = { id: "demo-fusion", quantity: 2 };
const savedTotal = 1_500_000;

async function request(path, { body, cookie } = {}) {
  const headers = { origin };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(origin + path, {
    method: body === undefined ? "GET" : "POST", redirect: "manual", headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function makeBuyer() {
  const email = "checkout-" + randomUUID() + "@petrolero.test";
  const signed = await request("/api/auth/sign-up/email", { body: { name: "Local Checkout", email, password } });
  assert.equal(signed.response.ok, true, "local test signup must succeed");
  let verificationUrl;
  for (let i = 0; i < 50 && !verificationUrl; i += 1) {
    const inbox = await fetch(mailpit + "/api/v1/messages", { signal: AbortSignal.timeout(5000) });
    const data = await inbox.json();
    const message = (data.messages ?? []).find(item => (item.To ?? []).some(to => to.Address === email));
    if (message) {
      const details = await fetch(mailpit + "/api/v1/message/" + encodeURIComponent(message.ID), { signal: AbortSignal.timeout(5000) });
      const mail = await details.json();
      const link = (mail.Text ?? "").match(/https?:\/\/[^\s<>"]+/g)?.find(url => url.includes("/api/auth/verify-email"));
      if (link) {
        const parsed = new URL(link);
        assert.equal(parsed.origin, origin);
        verificationUrl = parsed;
      }
    }
    if (!verificationUrl) await sleep(200);
  }
  assert.ok(verificationUrl, "expected a local verification email");
  const verification = await fetch(verificationUrl, { redirect: "manual", signal: AbortSignal.timeout(10000) });
  assert.ok(verification.status >= 200 && verification.status < 400);
  const login = await request("/api/auth/sign-in/email", { body: { email, password } });
  assert.ok(login.response.ok, "verified local buyer can sign in");
  const cookie = login.response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  assert.ok(cookie);
  const session = await request("/api/auth/get-session", { cookie });
  assert.ok(session.data?.user?.id);
  return { cookie, ownerId: session.data.user.id };
}

const buyer = await makeBuyer();
const other = await makeBuyer();
const base = {
  ownerId: buyer.ownerId, recipient: "Тестовый покупатель", phone: "+7 000 000-00-00",
  city: "Тестовый город", street: "Тестовая, 1", lines: [product],
  expectedSubtotalKopecks: savedTotal, testPayment: true,
};

const wrong = await request(orders, { ...buyer, body: { ...base, idempotencyKey: randomUUID(), expectedSubtotalKopecks: 1 } });
assert.equal(wrong.response.status, 409);
const empty = await request(orders, buyer);
assert.equal(empty.data.total, 0, "a price mismatch must not save an order");

async function create() {
  const body = { ...base, idempotencyKey: randomUUID() };
  const created = await request(orders, { ...buyer, body });
  assert.equal(created.response.status, 201);
  const replay = await request(orders, { ...buyer, body });
  assert.equal(replay.response.status, 200);
  assert.equal(replay.data.order.id, created.data.order.id, "retry must not create another order");
  return created.data.order.id;
}
const success = await create();
const can = await create();
const payment = id => orders + "/" + id + "/test-payment";
const view = id => orders + "/" + id;
async function testResult(id, status) {
  const detail = await request(view(id), buyer);
  assert.equal(detail.data.order.subtotalKopecks, savedTotal);
  assert.equal(detail.data.order.testPaymentStatus, status);
}
await testResult(success, "PENDING");
const denied = await request(payment(success), { ...other, body: { result: "SUCCEEDED" } });
assert.equal(denied.response.status, 404, "only the buyer can access their local test");
await testResult(success, "PENDING");
const good = await request(payment(success), { ...buyer, body: { result: "SUCCEEDED" } });
assert.equal(good.data.status, "SUCCEEDED");
const repeat = await request(payment(success), { ...buyer, body: { result: "SUCCEEDED" } });
assert.equal(repeat.response.status, 200, "repeated confirmation is safe");
const conflict = await request(payment(success), { ...buyer, body: { result: "CANCELED" } });
assert.equal(conflict.response.status, 409, "a completed test cannot change outcome");
const canceled = await request(payment(can), { ...buyer, body: { result: "CANCELED" } });
assert.equal(canceled.data.status, "CANCELED");
await testResult(success, "SUCCEEDED");
await testResult(can, "CANCELED");
console.log("PASS: verified local checkout, price confirmation, retry deduplication, and persisted success/cancellation.");
