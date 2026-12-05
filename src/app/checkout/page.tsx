import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import StorefrontChrome from "@/components/layout/StorefrontChrome";
import CheckoutPage from "@/features/checkout/CheckoutPage";
import { localCheckoutPaymentEnabled } from "@/lib/local-checkout-payment";
import { getCatalogProducts } from "@/lib/product-repository";

export const metadata: Metadata = {
  title: "Оформление заказа — Petrolero",
  description: "Демонстрационное оформление заказа в Petrolero.",
  robots: { index: false, follow: false },
};

async function CheckoutContent() {
  await connection();
  return <CheckoutPage catalogProducts={await getCatalogProducts()} localPayment={localCheckoutPaymentEnabled()} />;
}

export default function CheckoutRoute() {
  return (
    <StorefrontChrome>
      <Suspense fallback={<main className="pa-loading" role="status">Загрузка корзины…</main>}>
        <CheckoutContent />
      </Suspense>
    </StorefrontChrome>
  );
}
