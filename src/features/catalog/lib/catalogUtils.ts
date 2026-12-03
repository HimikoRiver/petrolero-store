import type { CatalogProduct } from "../data/catalogData";
import type { FilterKey } from "../types";
import { formatMoney } from "@/lib/format-money";

export function priceLabel(kopecks: number | null): string {
  return kopecks === null ? "Цена уточняется" : formatMoney(kopecks);
}

export function filterValues(product: CatalogProduct, key: FilterKey): string[] {
  return key === "viscosity"
    ? (product.viscosity ? [product.viscosity] : [])
    : product[key];
}
