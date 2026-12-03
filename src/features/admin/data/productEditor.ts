import type { ProductInput } from "@/lib/product-validation";

export type Product = ProductInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
};

export const CATEGORIES: { value: ProductInput["category"]; title: string }[] = [
  { value: "passenger", title: "Легковые" },
  { value: "motorcycle", title: "Мото" },
  { value: "commercial", title: "Грузовые" },
  { value: "additives", title: "Присадки" },
];
export const PACKAGING: { value: ProductInput["packaging"]; title: string }[] = [
  { value: "canister", title: "Канистра" },
  { value: "drum", title: "Бочка" },
  { value: "bottle", title: "Флакон" },
];

export const empty: ProductInput = {
  title: "", slug: "", sku: "", category: "passenger",
  description: "", packaging: "canister", image: null, galleryImages: [],
  priceKopecks: null, stockQuantity: 0, published: false,
  viscosity: null, volumeLiters: null,
  acea: [], api: [], approvals: [], ilsac: [],
};

export function slugify(value: string) {
  const rus = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";
  const lat = ["a","b","v","g","d","e","e","zh","z","i","y","k","l","m","n","o","p","r","s","t","u","f","h","ts","ch","sh","shch","","y","","e","yu","ya"];
  return value.trim().toLowerCase().split("").map(c => {
    const index = rus.indexOf(c);
    return index < 0 ? c : lat[index];
  }).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}


export type ActiveEditor = { id: string | null; draft: ProductInput };
