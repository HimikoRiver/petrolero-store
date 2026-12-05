import type { Metadata } from "next";
import { searchCanonical } from "@/lib/site-seo";
import HelpCenterPage from "@/features/help/HelpCenterPage";

export const metadata: Metadata = {
  alternates: searchCanonical("/help/faq"),
  title: "Частые вопросы — Petrolero",
  description: "Ответы о продукции, оформлении заказов и работе магазина Petrolero.",
};

export default function FaqPage() {
  return <HelpCenterPage topic="faq" />;
}
