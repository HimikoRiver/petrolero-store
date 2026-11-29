"use client";

import Link from "next/link";
import SiteFooter from "@/components/layout/footer/SiteFooter";
import { useCallback, useEffect, useRef } from "react";
import { useHeaderState } from "@/components/layout/header/HeaderStateProvider";
import CatalogOilCategories from "./components/CatalogOilCategories";
import CatalogAdditivesFeature from "./components/CatalogAdditivesFeature";
import CatalogToolbar from "./components/CatalogToolbar";
import CatalogProductCard from "./components/CatalogProductCard";
import CatalogQuickView from "./components/CatalogQuickView";
import CatalogCartDrawer from "@/features/cart/components/CatalogCartDrawer";
import CatalogCompareDialog from "./components/CatalogCompareDialog";
import useCatalogController from "./hooks/useCatalogController";
import type { CatalogProduct } from "./data/catalogData";
import "./styles/base.css";
import "./styles/dialogs.css";
import "./styles/polish.css";
import "./styles/responsive.css";
import "./styles/gallery.css";
import "./styles/additives.css";

export default function CatalogPage({ catalogProducts }: { catalogProducts: readonly CatalogProduct[] }) {
  const controller = useCatalogController(catalogProducts);
  const { department, category, search, setSearch, sortOrder, setSortOrder, selectedFilters, minPrice, setMinPrice, maxPrice, setMaxPrice, openFilter, setOpenFilter, view, setView, preview, setPreview, cartOpen, setCartOpen, cartLines, favoriteIds, favoritesReady, favoritesSaving, favoritesError, retryFavorites, compareIds, setCompareIds, favoritesOnly, setFavoritesOnly, compareOpen, setCompareOpen, feedback, setFeedback, filtersRef, filterOptions, products, filterCount, cartCount, comparedProducts, cartTotal, resetFilters, changeDepartment, changeCategory, toggleValue, updateQuantity, addToCart, toggleFavorite, toggleCompare, heading, closeLayers } = controller;

  // Supply catalog state and actions to the single header in RootLayout.
  const { setCatalogSearch, setCartCount, registerCatalogActions } = useHeaderState();
  const closeLayersRef = useRef(closeLayers);

  useEffect(() => {
    closeLayersRef.current = closeLayers;
  }, [closeLayers]);

  const openCartFromHeader = useCallback(() => {
    closeLayersRef.current();
    setFeedback(null);
    setCartOpen(true);
  }, [setCartOpen, setFeedback]);

  useEffect(() => {
    registerCatalogActions({ setSearch, openCart: openCartFromHeader });
    return () => registerCatalogActions(null);
  }, [registerCatalogActions, setSearch, openCartFromHeader]);

  useEffect(() => {
    setCatalogSearch(search);
  }, [search, setCatalogSearch]);

  useEffect(() => {
    setCartCount(cartCount);
  }, [cartCount, setCartCount]);


  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("search");
    if (query) setSearch(query);
  }, [setSearch]);

  return (
    <div className="petrolero-catalog-page">
      <main className="petrolero-catalog-main" data-department={department}>
        <nav className="petrolero-catalog-breadcrumbs" aria-label="Навигационная цепочка">
          <Link href="/">Главная</Link><span aria-hidden="true">/</span>
          <span>Каталог</span><span aria-hidden="true">/</span>
          <span aria-current="page">{heading.toLocaleLowerCase("ru-RU")}</span>
        </nav>

        <div className="petrolero-catalog-topline">
          <div className="petrolero-catalog-departments" role="group" aria-label="Группа товаров">
            <button aria-pressed={department === "oils"} onClick={() => changeDepartment("oils")} type="button">Моторные масла</button>
            <button aria-pressed={department === "additives"} onClick={() => changeDepartment("additives")} type="button">Присадки</button>
          </div>
        </div>

        <h1>{heading}</h1>

        {department === "additives" && <CatalogAdditivesFeature />}

        {department === "oils" && (
          <CatalogOilCategories
            selectedCategory={category}
            onCategoryChange={changeCategory}
          />
        )}

        <CatalogToolbar controller={controller} onCompareOpen={() => { closeLayers(); setCompareOpen(true); }} />

        {favoritesError && (
          <div className="petrolero-catalog-favorite-alert" role="alert">
            {favoritesError}
            <button type="button" onClick={retryFavorites}>Повторить</button>
          </div>
        )}

        {products.length > 0 ? (
          <div id="petrolero-catalog-products" className="petrolero-catalog-items" data-view={view}>
            {products.map((product) => (
              <CatalogProductCard
                key={product.id}
                product={product}
                onPreview={setPreview}
                onAdd={addToCart}
                isFavorite={favoriteIds.includes(product.id)}
                favoriteDisabled={!favoritesReady || favoritesSaving}
                isCompared={compareIds.includes(product.id)}
                onFavorite={toggleFavorite}
                onCompare={toggleCompare}
              />
            ))}
          </div>
        ) : (
          <div id="petrolero-catalog-products" className="petrolero-catalog-no-results" role="status">
            <h2>Товары не найдены</h2>
            <p>{catalogProducts.length ? "Измените фильтры или поисковый запрос." : "В каталоге пока нет опубликованных товаров."}</p>
            <button type="button" onClick={() => { resetFilters(); setSearch(""); }}>Сбросить фильтры</button>
          </div>
        )}
      </main>
      <SiteFooter />

      {feedback && !cartOpen && (
        <div className="petrolero-catalog-feedback" role="status">
          <span>{feedback.message}</span>
          {feedback.target === "cart" && <button type="button" onClick={() => { setFeedback(null); setCartOpen(true); }}>Корзина</button>}
          {feedback.target === "compare" && <button type="button" onClick={() => { setFeedback(null); setCompareOpen(true); }}>Сравнить</button>}
          <button type="button" aria-label="Закрыть уведомление" onClick={() => setFeedback(null)}>×</button>
        </div>
      )}

      {preview && <CatalogQuickView product={preview} onClose={() => setPreview(null)} onAdd={addToCart} />}

      {cartOpen && <CatalogCartDrawer products={catalogProducts} cartLines={cartLines} cartCount={cartCount} cartTotal={cartTotal} onClose={() => setCartOpen(false)} updateQuantity={updateQuantity} />}

      {compareOpen && <CatalogCompareDialog comparedProducts={comparedProducts} onClose={() => setCompareOpen(false)} onClear={() => setCompareIds([])} toggleCompare={toggleCompare} />}

    </div>
  );
}
