import "server-only";

export function localCheckoutPaymentEnabled() {
  if (process.env.CHECKOUT_LOCAL_PAYMENT !== "true" || process.env.CATALOG_SOURCE === "database" ||
      process.env.SITE_INDEXABLE === "true" || process.env.VERCEL_ENV) return false;
  try {
    const origin = new URL(process.env.BETTER_AUTH_URL ?? "");
    return (origin.protocol === "http:" || origin.protocol === "https:") &&
      ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  } catch {
    return false;
  }
}
