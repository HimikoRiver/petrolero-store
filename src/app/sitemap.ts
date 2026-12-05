import type { MetadataRoute } from "next";
import { getIndexableOrigin, SITE_SEARCH_PATHS } from "@/lib/site-seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getIndexableOrigin();
  if (!origin) return [];
  return SITE_SEARCH_PATHS.map(path => ({ url: new URL(path, origin).href }));
}
