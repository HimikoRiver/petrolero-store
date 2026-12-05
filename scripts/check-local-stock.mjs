// Run only with an isolated local petrolero_dev database and local Mailpit.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";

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


const dbUrl = new URL(process.env.DATABASE_URL || "");
assert.ok(["postgres:", "postgresql:"].includes(dbUrl.protocol));
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(dbUrl.hostname));
assert.equal(dbUrl.pathname, "/petrolero_dev");
assert.equal(dbUrl.port, "55432");
assert.equal(process.env.CHECKOUT_LOCAL_STOCK, "true");
assert.equal(process.env.CATALOG_SOURCE, "database");
assert.notEqual(process.env.SITE_INDEXABLE, "true");

const db = new pg.Client({ connectionString: dbUrl.href });
await db.connect();
const buyerIds = [];
const productId = "stock-test-" + randomUUID();
const secondId = "stock-test-" + randomUUID();
const visible = async (slug, phrase) => {
  const page = await fetch(origin + "/catalog/" + slug, { signal: AbortSignal.timeout(15000) });
  assert.equal(page.status, 200);
  assert.match(await page.text(), new RegExp(phrase));
};

try {
  for (const id of [productId, secondId]) {
    await db.query(
      `INSERT INTO "product" ("id","slug","sku","title","category","description","packaging","priceKopecks","stockQuantity","published")
       VALUES ($1,$1,$2,'Тест резервирования','passenger','Временный товар для теста','canister',20000,1,TRUE)`,
      [id, id.toUpperCase()],
    );
  }
  const first = await makeBuyer();
  buyerIds.push(first.ownerId);
  const second = await makeBuyer();
  buyerIds.push(second.ownerId);
  const one = (buyer, ids = [productId]) => ({
    ownerId: buyer.ownerId,
    recipient: "Тестовый покупатель", phone: "+7 000 000-00-00", city: "Тестовый город", street: "Тестовая, 1",
    lines: ids.map(id => ({ id, quantity: 1 })), expectedSubtotalKopecks: 20000 * ids.length,
    idempotencyKey: randomUUID(),
  });
  const create = (buyer, body = one(buyer)) => request(orders, { ...buyer, body });
  const both = [one(first), one(second)];
  const results = await Promise.all([create(first, both[0]), create(second, both[1])]);
  assert.deepEqual(results.map(x => x.response.status).sort(), [201, 409], JSON.stringify(results.map(x => x.data)));
  const wonAt = results.findIndex(x => x.response.status === 201);
  const winner = [first, second][wonAt];
  const loser = [second, first][wonAt];
  const won = results[wonAt].data.order.id;
  const holdPath = id => orders + "/" + id + "/stock-hold";
  const detail = id => orders + "/" + id;
  assert.equal((await request(detail(won), winner)).data.order.stockHold.status, "ACTIVE");
  const duplicate = await create(winner, both[wonAt]);
  assert.equal(duplicate.response.status, 200);
  assert.equal(duplicate.data.order.id, won);
  await visible(productId, "Нет в наличии");
  assert.equal((await create(loser, one(loser, [productId, secondId]))).response.status, 409);
  await visible(secondId, "В наличии");

  assert.equal((await request(holdPath(won), { ...loser, body: {} })).response.status, 404);
  assert.equal((await request(holdPath(won), { ...winner, body: {} })).data.status, "RELEASED");
  assert.equal((await request(holdPath(won), { ...winner, body: {} })).data.status, "RELEASED");
  await visible(productId, "В наличии");
  const heldAgain = await create(loser);
  assert.equal(heldAgain.response.status, 201);
  const expiredId = heldAgain.data.order.id;
  const timestamps = await db.query(
    'SELECT EXTRACT(EPOCH FROM ("expiresAt" - "createdAt"))::int AS seconds FROM "demo_stock_hold" WHERE "orderId" = $1',
    [expiredId],
  );
  assert.equal(timestamps.rows[0].seconds, 900);
  await db.query(
    `UPDATE "demo_stock_hold" SET "createdAt" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - interval '16 minutes',
     "expiresAt" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - interval '1 minute' WHERE "orderId" = $1`,
    [expiredId],
  );
  assert.equal((await request(detail(expiredId), loser)).data.order.stockHold.status, "EXPIRED");
  await visible(productId, "В наличии");
  assert.equal((await create(winner)).response.status, 201);
  const physical = await db.query('SELECT "stockQuantity" FROM "product" WHERE "id" = $1', [productId]);
  assert.equal(physical.rows[0].stockQuantity, 1, "test holds must never decrement physical stock");
  console.log("PASS: one winner for last unit, retry, all-or-none, owner release, expiry and unchanged stock");
} finally {
  if (buyerIds.length) await db.query('DELETE FROM "user" WHERE "id" = ANY($1::text[])', [buyerIds]);
  await db.query('DELETE FROM "product" WHERE "id" = ANY($1::text[])', [[productId, secondId]]);
  await db.end();
}
