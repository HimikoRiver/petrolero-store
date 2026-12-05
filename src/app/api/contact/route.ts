import { sendContactMail, getContactRecipient } from "@/lib/contact-mail";

const MAX_BODY_BYTES = 24 * 1024;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_SENDS = 40;
const MAX_PER_ADDRESS = 3;
let windowEnds = 0;
let sends = 0;
const addressCounts = new Map<string, number>();

function reserveSend(address: string) {
  const now = Date.now();
  if (now >= windowEnds) {
    windowEnds = now + WINDOW_MS;
    sends = 0;
    addressCounts.clear();
  }
  const key = address.toLowerCase();
  const count = addressCounts.get(key) ?? 0;
  if (sends >= MAX_SENDS || count >= MAX_PER_ADDRESS) {
    return Math.max(1, Math.ceil((windowEnds - now) / 1000));
  }
  addressCounts.set(key, count + 1);
  sends += 1;
  return 0;
}

function reply(status: number, retryAfter?: number) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (retryAfter) headers.set("Retry-After", String(retryAfter));
  return Response.json({ ok: status === 200 }, { status, headers });
}

async function parseBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError("Missing request body");
  try {
    let size = 0;
    let body = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode());
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw new RangeError("Request body exceeds limit");
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

function field(value: unknown, max: number, singleLine = false) {
  if (typeof value !== "string" || value.length > max) return null;
  if ((singleLine ? /[\u0000-\u001f\u007f]/ : /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/).test(value)) {
    return null;
  }
  return value.trim();
}

export async function POST(request: Request) {
  if (request.headers.get("Sec-Fetch-Site") === "cross-site") return reply(403);
  const contentType = request.headers.get("Content-Type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") return reply(415);
  if (Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES) return reply(413);

  let body: unknown;
  try {
    body = await parseBody(request);
  } catch (error) {
    return reply(error instanceof RangeError ? 413 : 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply(400);
  const data = body as Record<string, unknown>;
  if (typeof data.website === "string" && data.website.trim()) return reply(200);

  const name = field(data.name, 120, true);
  const email = field(data.email, 254, true);
  const phone = field(data.phone ?? "", 35, true);
  const message = field(data.message, 4000);
  if (!name || !email || !/^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/u.test(email) || phone === null || !message) {
    return reply(400);
  }
  const recipient = getContactRecipient();
  if (!recipient) return reply(503);

  // Per-process guard against bursts. Put a shared rate limit in front of this
  // endpoint when deploying multiple instances.
  const retryAfter = reserveSend(email);
  if (retryAfter) return reply(429, retryAfter);

  try {
    const accepted = await sendContactMail({ name, email, phone, message, recipient });
    return reply(accepted ? 200 : 502);
  } catch {
    // Don't log submitted contact details or SMTP credentials.
    console.error("Petrolero: contact SMTP delivery failed");
    return reply(502);
  }
}
