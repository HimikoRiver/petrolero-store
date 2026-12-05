import "server-only";
import { getPrisma } from "@/lib/prisma";
import { activeReservedQuantities } from "@/lib/stock-holds";
import { localStockTestEnabled } from "@/lib/local-stock-test";
import { CATALOG_PRODUCTS, type CatalogProduct } from "@/features/catalog/data/catalogData";

/**
 * The public storefront remains in presentation mode until an explicit switch.
 * Connecting PostgreSQL to work on the admin panel must not clear the demo
 * shown to clients. Real products are never merged with demo fixtures.
 *
 * Set CATALOG_SOURCE=database when the real catalog is ready to launch.
 */
export async function getCatalogProducts(): Promise<CatalogProduct[]> {
  if (process.env.CATALOG_SOURCE !== "database") return [...CATALOG_PRODUCTS];
  if (!process.env.DATABASE_URL) {
    throw new Error("CATALOG_SOURCE=database requires DATABASE_URL");
  }
  const rows = await getPrisma().product.findMany({
    where: { published: true, archivedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!localStockTestEnabled()) return rows.map(toCatalogProduct);
  const reserved = await activeReservedQuantities(getPrisma(), rows.map(row => row.id));
  return rows.map(row => toCatalogProduct({
    ...row, stockQuantity: Math.max(0, row.stockQuantity - (reserved.get(row.id) ?? 0)),
  }));
}

export function toCatalogProduct(row: {
  id: string; slug: string; title: string; sku: string; category: string;
  description: string; packaging: string; image: string | null;
  galleryImages: string[]; priceKopecks: number | null; stockQuantity: number;
  published: boolean; viscosity: string | null; volumeLiters: number | null;
  acea: string[]; api: string[]; approvals: string[]; ilsac: string[]; createdAt: Date;
}): CatalogProduct {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    sku: row.sku,
    category: row.category as CatalogProduct["category"],
    description: row.description,
    packaging: row.packaging as CatalogProduct["packaging"],
    image: row.image,
    gallery: [
      ...(row.image ? [{ kind: "image" as const, src: row.image, label: "Основное фото" }] : []),
      ...row.galleryImages.map((src, index) => ({
        kind: "image" as const, src, label: "Фото " + (index + 2),
      })),
    ],
    priceKopecks: row.priceKopecks,
    stockQuantity: row.stockQuantity,
    published: row.published,
    viscosity: row.viscosity ?? undefined,
    volumeLiters: row.volumeLiters ?? undefined,
    acea: row.acea, api: row.api,
    approvals: row.approvals, ilsac: row.ilsac,
    createdAt: row.createdAt.toISOString(),
    isDemo: false,
  };
}

export async function getPublishedProduct(slug: string): Promise<CatalogProduct | null> {
  if (process.env.CATALOG_SOURCE !== "database" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slug.length > 120) return null;
  const row = await getPrisma().product.findFirst({
    where: { slug, published: true, archivedAt: null },
  });
  if (!row) return null;
  if (!localStockTestEnabled()) return toCatalogProduct(row);
  const reserved = await activeReservedQuantities(getPrisma(), [row.id]);
  return toCatalogProduct({ ...row, stockQuantity: Math.max(0, row.stockQuantity - (reserved.get(row.id) ?? 0)) });
}

export async function getPublishedProductSitemap() {
  if (process.env.CATALOG_SOURCE !== "database") return [];
  return getPrisma().product.findMany({
    where: { published: true, archivedAt: null },
    select: { slug: true, updatedAt: true },
    orderBy: { slug: "asc" },
    take: 49_000, // The complete sitemap must stay below 50,000 URLs.
  });
}
