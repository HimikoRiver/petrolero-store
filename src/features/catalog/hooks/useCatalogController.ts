"use client";

import { useMemo, useState } from "react";
import useCatalogFilters from "./useCatalogFilters";
import useDemoCart from "@/features/cart/hooks/useDemoCart";
import useCatalogCollections from "./useCatalogCollections";
import { type CatalogProduct } from "../data/catalogData";
import type { CatalogFeedback } from "../types";

export default function useCatalogController(catalogProducts: readonly CatalogProduct[]) {
  const [preview, setPreview] = useState<CatalogProduct | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [feedback, setFeedback] = useState<CatalogFeedback | null>(null);
  const { cartLines, cartCount, cartTotal, updateQuantity } = useDemoCart(catalogProducts, true);
  const { favoriteIds, favoritesReady, favoritesSaving, favoritesError, toggleFavoriteId, retryFavorites, compareIds, setCompareIds } = useCatalogCollections(catalogProducts);

  const {department, category, search, setSearch, sortOrder, setSortOrder, selectedFilters, minPrice, setMinPrice, maxPrice, setMaxPrice, openFilter, setOpenFilter, view, setView, favoritesOnly, setFavoritesOnly, filtersRef, filterOptions, products, filterCount, resetFilters, changeDepartment, changeCategory, toggleValue, heading} = useCatalogFilters(catalogProducts, favoriteIds);
  const comparedProducts = useMemo(() => compareIds.map((id) => catalogProducts.find((item) => item.id === id)).filter((item): item is CatalogProduct => Boolean(item)), [catalogProducts, compareIds]);
  const addToCart = (product: CatalogProduct) => {
    if (!product.isDemo && product.stockQuantity <= 0) {
      setFeedback({ message: "Товара нет в наличии" });
      return;
    }
    if (!updateQuantity(product.id, 1)) {
      setFeedback({message:"Достигнут лимит корзины или доступный остаток",target:"cart"});
      return;
    }
    setFeedback({ message: "Товар добавлен в корзину", target: "cart" });
  };

  const toggleFavorite = async (product: CatalogProduct) => {
    const added = await toggleFavoriteId(product.id);
    if (added === null) {
      setFeedback({ message: "Не удалось сохранить избранное. Повторите попытку." });
      return;
    }
    setFeedback({ message: added ? "Добавлено в избранное" : "Убрано из избранного" });
  };

  const toggleCompare = (product: CatalogProduct) => {
    const alreadyCompared = compareIds.includes(product.id);
    if (!alreadyCompared && compareIds.length >= 3) {
      setFeedback({ message: "Для сравнения можно выбрать до трёх товаров", target: "compare" });
      return;
    }
    setCompareIds((current) => current.includes(product.id)
      ? current.filter((id) => id !== product.id)
      : [...current, product.id],
    );
    setFeedback({
      message: alreadyCompared ? "Убрано из сравнения" : "Добавлено в сравнение",
      target: "compare",
    });
  };

  const closeLayers = () => {
    setPreview(null);
    setCartOpen(false);
    setCompareOpen(false);
  };


  return { department, category, search, setSearch, sortOrder, setSortOrder, selectedFilters, minPrice, setMinPrice, maxPrice, setMaxPrice, openFilter, setOpenFilter, view, setView, preview, setPreview, cartOpen, setCartOpen, cartLines, favoriteIds, favoritesReady, favoritesSaving, favoritesError, retryFavorites, compareIds, setCompareIds, favoritesOnly, setFavoritesOnly, compareOpen, setCompareOpen, feedback, setFeedback, filtersRef, filterOptions, products, filterCount, cartCount, comparedProducts, cartTotal, resetFilters, changeDepartment, changeCategory, toggleValue, updateQuantity, addToCart, toggleFavorite, toggleCompare, heading, closeLayers };
}
