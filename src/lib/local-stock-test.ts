import "server-only";

export function localStockTestEnabled() {
  if (process.env.CHECKOUT_LOCAL_STOCK !== "true" || process.env.CATALOG_SOURCE !== "database" ||
      process.env.SITE_INDEXABLE === "true" || process.env.VERCEL_ENV) return false;
  try {
    const origin = new URL(process.env.BETTER_AUTH_URL ?? "");
    const database = new URL(process.env.DATABASE_URL ?? "");
    return (origin.protocol === "http:" || origin.protocol === "https:") &&
      ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) &&
      ["postgres:", "postgresql:"].includes(database.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) &&
      database.pathname === "/petrolero_dev" && database.port === "55432";
  } catch {
    return false;
  }
}
