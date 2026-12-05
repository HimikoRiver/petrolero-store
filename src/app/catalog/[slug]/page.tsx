import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import StorefrontChrome from "@/components/layout/StorefrontChrome";
import ProductGallery from "@/features/catalog/components/ProductGallery";
import ProductPurchase from "@/features/catalog/components/ProductPurchase";
import { priceLabel } from "@/features/catalog/lib/catalogUtils";
import { getPublishedProduct } from "@/lib/product-repository";
import { getIndexableOrigin, productPath } from "@/lib/site-seo";
import "@/features/catalog/styles/gallery.css";
import "./product-page.css";

type Props = { params: Promise<{ slug: string }> };
const readProduct = cache(getPublishedProduct);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await readProduct((await params).slug);
  if (!product) return { title: "Товар не найден — Petrolero", robots: { index: false, follow: false } };
  const origin = getIndexableOrigin();
  const title = product.title + " — Petrolero";
  const description = product.description.replace(/\s+/g, " ").trim().slice(0, 157);
  const canonical = origin ? new URL(productPath(product.slug), origin).href : null;
  return {
    title,
    description,
    ...(canonical ? {
      alternates: { canonical },
      openGraph: { type: "website", title, description, url: canonical, siteName: "Petrolero" },
    } : {}),
  };
}

async function ProductContent({ params }: Props) {
  const product = await readProduct((await params).slug);
  if (!product) notFound();

  const specs = [
    ["Артикул", product.sku],
    ["Вязкость SAE", product.viscosity],
    ["Объём", product.volumeLiters ? (product.volumeLiters < 1 ? product.volumeLiters * 1000 + " мл" : product.volumeLiters + " л") : null],
    ["ACEA", product.acea.join(", ")],
    ["API", product.api.join(", ")],
    ["ILSAC", product.ilsac.join(", ")],
    ["Допуски", product.approvals.join(", ")],
  ];
  return (
    <main className="petrolero-product-page">
      <nav className="petrolero-product-page__breadcrumb" aria-label="Навигационная цепочка">
        <Link href="/">Главная</Link><span aria-hidden="true">/</span>
        <Link href="/catalog">Каталог</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{product.title}</span>
      </nav>
      <article className="petrolero-product-page__grid">
        <div className="petrolero-product-page__media">
          <ProductGallery image={product.image} gallery={product.gallery} title={product.title} eager />
        </div>
        <div className="petrolero-product-page__details">
          <h1>{product.title}</h1>
          <p className="petrolero-product-page__description">{product.description}</p>
          <dl className="petrolero-product-page__specs">
            {specs.filter(([, value]) => value).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          <div className="petrolero-product-page__price">
            <strong>{priceLabel(product.priceKopecks)}</strong>
            <span>{product.stockQuantity > 0 ? "В наличии" : "Нет в наличии"}</span>
          </div>
          <ProductPurchase product={{ id: product.id, priceKopecks: product.priceKopecks, stockQuantity: product.stockQuantity }} />
        </div>
      </article>
    </main>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <StorefrontChrome>
      <Suspense fallback={<main className="petrolero-product-page" role="status">Загрузка товара…</main>}>
        <ProductContent params={params} />
      </Suspense>
    </StorefrontChrome>
  );
}
