import type { Metadata } from "next";
import { searchCanonical } from "@/lib/site-seo";
import HelpCenterPage from "@/features/help/HelpCenterPage";

export const metadata: Metadata = {
  alternates: searchCanonical("/help/delivery-payment"),
  title: "Доставка и оплата — Petrolero",
  description: "Доставка и оплата заказов Petrolero: информация для покупателей.",
};

export default function DeliveryPaymentPage() {
  return <HelpCenterPage topic="delivery-payment" />;
}
