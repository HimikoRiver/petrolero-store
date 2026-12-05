import type { Metadata } from "next";
import { searchCanonical } from "@/lib/site-seo";
import HelpCenterPage from "@/features/help/HelpCenterPage";

export const metadata: Metadata = {
  alternates: searchCanonical("/help/warranty-returns"),
  title: "Гарантия и возврат — Petrolero",
  description: "Информация о гарантии, обращениях, обмене и возврате продукции Petrolero.",
};

export default function WarrantyReturnsPage() {
  return <HelpCenterPage topic="warranty-returns" />;
}
