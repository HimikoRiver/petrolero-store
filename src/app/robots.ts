import type { MetadataRoute } from "next";
import { getIndexableOrigin } from "@/lib/site-seo";

export default function robots(): MetadataRoute.Robots {
  const origin = getIndexableOrigin();
  return {
    // Let crawlers see the noindex directive on preview and service pages.
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    ...(origin ? { sitemap: new URL("/sitemap.xml", origin).href } : {}),
  };
}
