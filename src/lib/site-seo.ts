export const SITE_SEARCH_PATHS = [
  "/",
  "/catalog",
  "/help/delivery-payment",
  "/help/warranty-returns",
  "/help/faq",
] as const;

export function getIndexableOrigin() {
  // Preview and demo builds should never advertise a public canonical domain.
  if (process.env.SITE_INDEXABLE !== "true" || process.env.CATALOG_SOURCE !== "database" ||
      process.env.VERCEL_ENV === "preview") return null;
  try {
    const url = new URL(process.env.SITE_URL ?? "");
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        url.pathname !== "/" || url.search || url.hash || !url.hostname.includes(".") ||
        url.hostname.endsWith(".localhost")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function searchCanonical(path: (typeof SITE_SEARCH_PATHS)[number]) {
  const origin = getIndexableOrigin();
  return origin ? { canonical: new URL(path, origin).href } : undefined;
}

export function productPath(slug: string) {
  return `/catalog/${encodeURIComponent(slug)}` as const;
}
