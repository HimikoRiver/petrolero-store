"use client";

import Link from "next/link";
import { useState } from "react";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import useDemoCart, { type CartProduct } from "@/features/cart/hooks/useDemoCart";

export default function ProductPurchase({ product }: { product: CartProduct }) {
  // A product page only knows one SKU, so it must not prune the shared cart.
  const { cartHydrated, updateQuantity } = useDemoCart([product]);
  const [feedback, setFeedback] = useState<"added" | "limited" | null>(null);
  const available = product.priceKopecks !== null && (product.stockQuantity ?? 0) > 0;
  if (!available) return null;
  return (
    <div>
      <div className="petrolero-product-page__actions">
        <GoldShimmerButton type="button" disabled={!cartHydrated}
          onClick={() => setFeedback(updateQuantity(product.id, 1) ? "added" : "limited")}>
          В корзину
        </GoldShimmerButton>
        <Link href="/catalog?cart=open" prefetch={false}>Посмотреть корзину</Link>
      </div>
      <p className="petrolero-product-page__status" role="status">
        {feedback === "added" && "Товар добавлен в корзину."}
        {feedback === "limited" && "Больше добавить не получится: достигнут лимит корзины или остаток товара."}
      </p>
    </div>
  );
}
