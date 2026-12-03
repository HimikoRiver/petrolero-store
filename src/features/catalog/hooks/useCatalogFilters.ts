"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {CATALOG_CATEGORIES, type CatalogProduct} from "../data/catalogData";
import {FILTERS,EMPTY_FILTERS} from "../data/catalogConfig";
import {filterValues} from "../lib/catalogUtils";
import type {Department,OilCategory,SortOrder,FilterKey,FilterSelections} from "../types";
export default function useCatalogFilters(catalogProducts: readonly CatalogProduct[], favoriteIds: readonly string[]) {
  const [department, setDepartment] = useState<Department>("oils");
  const [category, setCategory] = useState<OilCategory>("all");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("default");
  const [selectedFilters, setSelectedFilters] = useState<FilterSelections>(EMPTY_FILTERS);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [favoritesOnly,setFavoritesOnly] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openFilter) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !filtersRef.current?.contains(event.target)) {
        setOpenFilter(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenFilter(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openFilter]);

  const scopedProducts = useMemo(
    () => catalogProducts.filter((product) =>
      product.published &&
      (department === "additives"
        ? product.category === "additives"
        : product.category !== "additives" && (category === "all" || product.category === category)),
    ),
    [catalogProducts, department, category],
  );

  const filterOptions = useMemo(() => {
    const entries = FILTERS.map(({ key }) => [
      key,
      [...new Set(scopedProducts.flatMap((product) => filterValues(product, key)))].sort(
        (a, b) => a.localeCompare(b, "ru", { numeric: true }),
      ),
    ]);
    return Object.fromEntries(entries) as Record<FilterKey, string[]>;
  }, [scopedProducts]);

  const products = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("ru");
    const filtered = scopedProducts.filter((product) => {
      if (favoritesOnly && !favoriteIds.includes(product.id)) return false;
      if (normalizedSearch && ![
        product.title, product.sku, product.description, product.viscosity || "",
      ].join(" ").toLocaleLowerCase("ru").includes(normalizedSearch)) return false;

      const price = product.priceKopecks === null ? null : product.priceKopecks / 100;
      const from = minPrice === "" ? null : Number(minPrice);
      const to = maxPrice === "" ? null : Number(maxPrice);
      if (from !== null && (price === null || price < from)) return false;
      if (to !== null && (price === null || price > to)) return false;

      return FILTERS.every(({ key }) =>
        selectedFilters[key].length === 0 ||
        selectedFilters[key].some((value) => filterValues(product, key).includes(value)),
      );
    });

    if (sortOrder === "newest") {
      filtered.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    } else if (sortOrder.startsWith("price-")) {
      const direction = sortOrder === "price-asc" ? 1 : -1;
      filtered.sort((a, b) => {
        if (a.priceKopecks === null && b.priceKopecks === null) return 0;
        if (a.priceKopecks === null) return 1;
        if (b.priceKopecks === null) return -1;
        return (a.priceKopecks - b.priceKopecks) * direction;
      });
    }
    return filtered;
  }, [scopedProducts, search, minPrice, maxPrice, selectedFilters, sortOrder, favoritesOnly, favoriteIds]);

  const filterCount = Object.values(selectedFilters).reduce((total, selected) => total + selected.length, 0)
    + Number(Boolean(minPrice || maxPrice));
  const resetFilters = () => {
    setSelectedFilters(EMPTY_FILTERS);
    setMinPrice("");
    setMaxPrice("");
    setOpenFilter(null);
  };

  const changeDepartment = (value: Department) => {
    setDepartment(value);
    setCategory("all");
    resetFilters();
  };

  const changeCategory = (value: OilCategory) => {
    setCategory(value);
    resetFilters();
  };

  const toggleValue = (key: FilterKey, value: string) => {
    setSelectedFilters((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((selected) => selected !== value)
        : [...current[key], value],
    }));
  };

  const heading = department === "additives"
    ? "ПРИСАДКИ"
    : category === "all"
      ? "МОТОРНЫЕ МАСЛА"
      : CATALOG_CATEGORIES.find((item) => item.id === category)?.title.toLocaleUpperCase("ru-RU")
        || "МОТОРНЫЕ МАСЛА";

  return {department, category, search, setSearch, sortOrder, setSortOrder, selectedFilters, minPrice, setMinPrice, maxPrice, setMaxPrice, openFilter, setOpenFilter, view, setView, favoritesOnly, setFavoritesOnly, filtersRef, filterOptions, products, filterCount, resetFilters, changeDepartment, changeCategory, toggleValue, heading};
}
