import fs from "node:fs";
import ts from "typescript";
import vm from "node:vm";
import assert from "node:assert/strict";
function load(file, imports = {}, globals = {}) { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, require: n => imports[n] ?? {}, ...globals }); return exports; }
(async () => {
    let persisted = JSON.stringify([{ id: 'oil', quantity: 1 }]);
    const subscriptions = new Set();
    const react = {
        useMemo: fn => fn(),
        useEffect: fn => fn(),
        useSyncExternalStore: (subscribe, snapshot) => {
            if (!subscriptions.has(subscribe)) {
                subscriptions.add(subscribe);
                subscribe(() => { });
            }
            return snapshot();
        },
    };
    const cart = load('src/features/cart/hooks/useDemoCart.ts', { react, '@/features/cart/limits': load('src/features/cart/limits.ts') }, {
        localStorage: { getItem: () => persisted, setItem: (_, value) => { persisted = value; } },
        window: { addEventListener: () => { }, removeEventListener: () => { } },
    });
    const products = [{ id: 'oil', priceKopecks: 10050, stockQuantity: 20 }];
    const first = cart.default(products);
    assert.equal(first.cartHydrated, true);
    first.updateQuantity('oil', 1);
    first.updateQuantity('oil', 1);
    assert.equal(cart.default(products).cartCount, 3, 'rapid additions must not lose updates');
    assert.equal(cart.useCartCount(), 3, 'header and cart share their state');
    first.updateQuantity('oil', 100);
    assert.equal(cart.default(products).cartCount, 20, 'per-product cap');
    const partial = cart.default([{ id: 'other', priceKopecks: 1, stockQuantity: 20 }]);
    partial.updateQuantity('other', 1);
    assert.equal(JSON.parse(persisted).length, 2, 'a partial product list must preserve other cart items');
    cart.default([{...products[0],stockQuantity:2}], true);
    assert.equal(cart.useCartCount(),2,'complete catalog removes unavailable items and clamps stock');
    cart.default([], true);
    assert.equal(cart.useCartCount(),0,'empty authoritative catalog clears stale cart');
    cart.default(products).clearCart();
    assert.equal(cart.useCartCount(), 0);
    console.log('PASS: rapid cart actions, shared count, quantity limits, partial catalog preservation');
    const { planFavoriteMerge } = load('src/features/favorites/favoriteLimits.ts');
    const savedFavorites = Array.from({ length: 99 }, (_, index) => String(index));
    const plan = planFavoriteMerge(savedFavorites, ['0', 'new-a', 'new-a', 'new-b']);
    assert.equal(plan.accepted.join(','), 'new-a');
    assert.equal(plan.rejected.join(','), 'new-b');
    assert.equal(planFavoriteMerge([...savedFavorites, 'last'], ['new']).accepted.length, 0);
    const pager = load('src/lib/demo-orders.ts', { '@/lib/prisma': { getPrisma: () => ({
                $transaction: fn => fn({ demoOrder: { count: async () => 51, findMany: async (query) => {
                            assert.equal(query.where.userId, 'buyer-a');
                            assert.equal(query.skip, 40);
                            assert.equal(query.take, 20);
                            return [];
                        } } }),
            }) } });
    const lastPage = await pager.findDemoOrderPage('buyer-a', 999);
    assert.equal(lastPage.page, 3);
    assert.equal(lastPage.total, 51);
    console.log('PASS: favorites partial merge and order pagination beyond 50 records');
    const { formatMoney } = load('src/lib/format-money.ts');
    assert.match(formatMoney(10050), /100,5/);
    assert.match(formatMoney(20100), /201/);
    let rows = [];
    let writes = 0;
    let queue = Promise.resolve();
    const tx = { $queryRaw: async () => [], demoOrder: { findUnique: async ({ where }) => rows.find(r => r.userId === where.userId_idempotencyKey.userId && r.idempotencyKey === where.userId_idempotencyKey.idempotencyKey) ?? null, count: async () => rows.length, create: async ({ data }) => { writes++; rows.push(data); return { id: data.id, reference: data.reference }; } } };
    const db = { ...tx, $transaction: fn => { const job = queue.then(() => fn(tx)); queue = job.catch(() => { }); return job; } };
    const service = load('src/lib/demo-order-service.ts', { '@/lib/prisma': { getPrisma: () => db } });
    const input = { id: '1', reference: 'PTR-1', userId: 'buyer-a', idempotencyKey: 'attempt-1', requestHash: 'hash-1' };
    const results = await Promise.all([service.saveDemoOrder(input), service.saveDemoOrder(input)]);
    assert.equal(writes, 1);
    assert.equal(results.filter(r => r.replayed).length, 1);
    await assert.rejects(service.saveDemoOrder({ ...input, requestHash: 'different' }));
    assert.equal(await service.replayDemoOrder('buyer-b', 'attempt-1', 'hash-1'), null);
    console.log('PASS: money precision, concurrent retry deduplication (mock transaction), conflicting retry and owner isolation');
    let recipient = 'contact@petrolero.test';
    let failDelivery = false;
    const outgoing = [];
    const contact = load('src/app/api/contact/route.ts', {
        '@/lib/contact-mail': {
            getContactRecipient: () => recipient,
            sendContactMail: async data => {
                if (failDelivery) throw new Error('test SMTP failure');
                outgoing.push(data);
                return true;
            },
        },
    }, { Request, Response, Headers, TextDecoder, console: { error() {} } });
    const details = { name: 'Покупатель', email: 'visitor@petrolero.test', message: 'Вопрос о товаре' };
    const contactPost = (body, headers = {}) => contact.POST(new Request('http://localhost/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
    }));
    assert.equal((await contactPost({ ...details, email: 'invalid' })).status, 400);
    assert.equal((await contactPost({ ...details, website: 'bot.example.test' })).status, 200);
    assert.equal((await contactPost(details, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await contactPost({ ...details, message: 'a'.repeat(25000) })).status, 413);
    assert.equal(outgoing.length, 0, 'ignored or invalid requests must not send email');
    recipient = null;
    assert.equal((await contactPost(details)).status, 503);
    recipient = 'contact@petrolero.test';
    failDelivery = true;
    assert.equal((await contactPost(details)).status, 502);
    failDelivery = false;
    assert.equal((await contactPost({ ...details, to: 'ignored@example.test' })).status, 200);
    assert.equal(outgoing[0].recipient, recipient, 'the browser cannot pick the recipient');
    assert.equal(outgoing[0].email, details.email);
    assert.equal((await contactPost(details)).status, 200);
    const limited = await contactPost(details);
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('Retry-After')) > 0);
    assert.equal(outgoing.length, 2);
    console.log('PASS: contact form validation, fixed recipient, SMTP failure and throttling');
    const localConfig = { CHECKOUT_LOCAL_PAYMENT: 'true', CATALOG_SOURCE: 'demo', BETTER_AUTH_URL: 'http://127.0.0.1:3000' };
    const simEnabled = env => load('src/lib/local-checkout-payment.ts', {}, { process: { env }, URL }).localCheckoutPaymentEnabled();
    assert.equal(simEnabled(localConfig), true);
    for (const overrides of [
        { CHECKOUT_LOCAL_PAYMENT: 'false' }, { CATALOG_SOURCE: 'database' },
        { SITE_INDEXABLE: 'true' }, { VERCEL_ENV: 'preview' },
        { BETTER_AUTH_URL: 'https://petrolero.example' },
    ]) assert.equal(simEnabled({ ...localConfig, ...overrides }), false);
    console.log('PASS: local payment simulator cannot run on an indexable site, database catalog or Vercel');
    const expected = { orderId: '00000000-0000-0000-0000-000000000001', reference: 'PTR-LOCAL', subtotalKopecks: 12345 };
    const credentials = { shopId: '12345', secret: 'mock-test-key' };
    const returnUrl = 'http://127.0.0.1:3000/account/orders/' + expected.orderId;
    const validPayment = {
        id: 'TEST-PAYMENT-1', test: true, paid: false, status: 'pending',
        amount: { value: '123.45', currency: 'RUB' },
        metadata: { petrolero_order_id: expected.orderId },
        confirmation: { confirmation_url: 'https://yoomoney.ru/checkout/example' },
    };
    let apiReply = validPayment;
    let sent;
    const yoo = load('src/lib/yookassa-test.ts', {
        '@/lib/local-checkout-payment': { localCheckoutPaymentEnabled: () => true },
    }, {
        URL, Headers, Buffer, AbortSignal,
        fetch: async (url, options) => {
            sent = { url, options };
            return Response.json(apiReply);
        },
    });
    const payment = await yoo.createYooTestPayment(credentials, expected, returnUrl);
    assert.equal(payment.confirmationUrl, validPayment.confirmation.confirmation_url);
    assert.equal(sent.url, 'https://api.yookassa.ru/v3/payments');
    assert.equal(sent.options.headers.get('Idempotence-Key'), expected.orderId);
    assert.deepEqual(JSON.parse(sent.options.body).amount, validPayment.amount);
    assert.equal(JSON.parse(sent.options.body).confirmation.return_url, returnUrl);
    apiReply = { ...validPayment, confirmation: { confirmation_url: 'https://unrelated.example/pay' } };
    assert.equal((await yoo.readYooTestPayment(credentials, expected, validPayment.id)).confirmationUrl, null);
    assert.equal(sent.options.method, 'GET');
    assert.equal(sent.options.body, undefined);
    for (const changes of [
        { test: false },
        { id: 'OTHER-PAYMENT' },
        { amount: { value: '1.00', currency: 'RUB' } },
        { amount: { value: '123.45', currency: 'USD' } },
        { metadata: { petrolero_order_id: 'another-order' } },
        { status: 'succeeded', paid: false },
    ]) {
        apiReply = { ...validPayment, ...changes };
        await assert.rejects(yoo.readYooTestPayment(credentials, expected, validPayment.id));
    }
    apiReply = { ...validPayment, status: 'succeeded', paid: true };
    assert.equal((await yoo.readYooTestPayment(credentials, expected, validPayment.id)).status, 'SUCCEEDED');
    apiReply = { ...validPayment, status: 'canceled' };
    assert.equal((await yoo.readYooTestPayment(credentials, expected, validPayment.id)).status, 'CANCELED');
    console.log('PASS: YooKassa test adapter validates ID, amount, order, test flag and confirmation URL');
    const stockEnv = {
        CHECKOUT_LOCAL_STOCK: 'true', CATALOG_SOURCE: 'database',
        BETTER_AUTH_URL: 'http://127.0.0.1:3000',
        DATABASE_URL: 'postgresql://test:test@127.0.0.1:55432/petrolero_dev',
    };
    const stockEnabled = env => load('src/lib/local-stock-test.ts', {}, { process: { env }, URL }).localStockTestEnabled();
    assert.equal(stockEnabled(stockEnv), true);
    for (const overrides of [
        { CHECKOUT_LOCAL_STOCK: 'false' }, { CATALOG_SOURCE: 'demo' },
        { SITE_INDEXABLE: 'true' }, { VERCEL_ENV: 'preview' },
        { DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/petrolero_dev' },
        { DATABASE_URL: 'postgresql://test:test@db.example:55432/petrolero_dev' },
        { DATABASE_URL: 'postgresql://test:test@127.0.0.1:55432/petrolero_prod' },
    ]) assert.equal(stockEnabled({ ...stockEnv, ...overrides }), false);
    console.log('PASS: stock reservation rehearsal can only target the isolated local database');
})().catch(e => { console.error(e); process.exitCode = 1; });
