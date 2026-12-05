import type { Metadata } from "next";
import { searchCanonical } from "@/lib/site-seo";
import HomePage from "@/features/home/HomePage";

export const metadata: Metadata = {
  title: "Petrolero — моторные масла и присадки",
  description: "Моторные масла и присадки Petrolero для легковых автомобилей, мотоциклов и грузового транспорта. Каталог, характеристики и контакты.",
  alternates: searchCanonical("/"),
};

export default function Home() {
  return <HomePage />;
}
