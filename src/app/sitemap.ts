import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublishedProductSitemap } from "@/lib/product-repository";
import { getIndexableOrigin, productPath, SITE_SEARCH_PATHS } from "@/lib/site-seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getIndexableOrigin();
  if (!origin) return [];
  // Read published product URLs from the live catalog, never from a build-time snapshot.
  await connection();
  const products = await getPublishedProductSitemap();
  return [
    ...SITE_SEARCH_PATHS.map(path => ({ url: new URL(path, origin).href })),
    ...products.map(({ slug, updatedAt }) => ({
      url: new URL(productPath(slug), origin).href,
      lastModified: updatedAt,
    })),
  ];
}
