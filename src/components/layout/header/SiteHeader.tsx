"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BrandLogo from "./BrandLogo";
import MenuShowcase from "@/features/menu/MenuShowcase";
import { SearchIcon, AccountIcon, CartIcon } from "./HeaderIcons";
import "./SiteHeader.css";

type Panel = "cart" | null;
const COMPACT_NAV_QUERY = "(max-width: 1100px), (max-width: 1400px) and (pointer: coarse)";

type PetroleroHeaderProps = {
  phase: 0 | 1 | 2 | 3;
  reducedMotion: boolean;
  mode?: "home" | "catalog" | "inner";
  onSearchChange?: (value: string) => void;
  cartCount?: number;
  onCartOpen?: () => void;
};

export default function SiteHeader({
  phase,
  reducedMotion,
  mode = "home",
  onSearchChange,
  cartCount = 0,
  onCartOpen,
}: PetroleroHeaderProps) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [navHidden, setNavHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Scroll down to tuck navigation away; up to bring it back.
  // Compact layouts use scroll direction and edge gestures instead of the chevron.
  useEffect(() => {
    let lastY = Math.max(0, window.scrollY);

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastY;
      if (Math.abs(delta) < 6) return;
      lastY = currentY;

      if (currentY < 35 && !window.matchMedia(COMPACT_NAV_QUERY).matches) {
        setNavHidden(false);
        return;
      }

      // Do not interrupt intro animation or currently open header controls.
      if (phase !== 3 || menuOpen || searchOpen || panel !== null) return;

      if (delta > 0 && currentY > 125) {
        setNavHidden(true);
      } else if (delta < 0) {
        setNavHidden(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [phase, menuOpen, searchOpen, panel]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => { if (phase === 3 && window.scrollY > 125) setNavHidden(true); });
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // Mobile edge gestures work even when navigation is off-screen.
  useEffect(() => {
    if (phase !== 3 || menuOpen || searchOpen || panel !== null) return;
    const mobile = window.matchMedia(COMPACT_NAV_QUERY);
    let start: { x: number; y: number; id: number } | null = null;

    const onStart = (event: TouchEvent) => {
      start = null;
      if (!mobile.matches || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const headerHeight = window.matchMedia("(max-width: 620px)").matches ? 70 : 86;
      if (touch.clientY > (navHidden ? 32 : headerHeight)) return;
      start = { x: touch.clientX, y: touch.clientY, id: touch.identifier };
    };
    const onEnd = (event: TouchEvent) => {
      if (!start) return;
      const initial = start;
      start = null;
      const touch = Array.from(event.changedTouches).find((item) => item.identifier === initial.id);
      if (!touch || !mobile.matches) return;
      const dx = touch.clientX - initial.x;
      const dy = touch.clientY - initial.y;
      if (Math.abs(dy) < 28 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
      setNavHidden(dy < 0);
    };
    const onCancel = () => { start = null; };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onCancel);
    };
  }, [phase, menuOpen, searchOpen, panel, navHidden]);

  useEffect(() => {
    if (!navHidden) return;
    const frame = requestAnimationFrame(() => { setSearchOpen(false); setPanel(null); });
    return () => cancelAnimationFrame(frame);
  }, [navHidden]);

  useEffect(() => {
    if (!searchOpen) return;
    searchRef.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (mode === "catalog") setSearch("");
      setSearchOpen(false);
      searchWrapRef.current?.querySelector("button")?.focus();
    };
    const handleOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !searchWrapRef.current?.contains(event.target)) {
        if (mode === "catalog") setSearch("");
        setSearchOpen(false);
      }
    };
    document.addEventListener("keydown", handleEscape);
    document.addEventListener("pointerdown", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("pointerdown", handleOutside);
    };
  }, [searchOpen, mode]);

  useEffect(() => {
    if (!panel) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [panel]);

  const toggleSearch = () => {
    setNavHidden(false);
    setPanel(null);
    setSearchOpen((current) => !current);
  };

  const openPanel = (next: Exclude<Panel, null>) => {
    setNavHidden(false);
    setSearchOpen(false);
    setPanel((current) => current === next ? null : next);
  };

  const toggleMenu = () => {
    setSearchOpen(false);
    setPanel(null);
    setNavHidden(false);
    setMenuOpen((current) => !current);
  };

  const toggleNavVisibility = () => {
    setNavHidden((current) => !current);
  };

  const submitSearch = () => {
    setSearchOpen(false);

    if (mode === "catalog") {
      // The catalog retains the live filter; clear only the input draft.
      setSearch("");
      document.getElementById("petrolero-catalog-products")?.scrollIntoView({
        behavior: reducedMotion ? "instant" : "smooth",
      });
      return;
    }

    const query = search.trim();
    setSearch("");
    router.push(query ? `/catalog?search=${encodeURIComponent(query)}` : "/catalog");
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitSearch();
  };

  const handleSearchTrigger = () => {
    const query = search;
    if (searchOpen && query.trim()) {
      submitSearch();
    } else {
      toggleSearch();
    }
  };

  const handleCartClick = () => {
    if (mode !== "catalog") {
      setSearchOpen(false);
      router.push("/catalog?cart=open");
      return;
    }
    if (mode === "catalog" && onCartOpen) {
      setSearchOpen(false);
      onCartOpen();
      return;
    }
    openPanel("cart");
  };

  return (
    <>
      <div
        className="petrolero-fixed-header"
        data-phase={phase}
        data-hidden={navHidden && phase === 3}
      >
        <div className="petrolero-fixed-brand" data-catalog={mode !== "home"}>
          {mode !== "home" ? (
            <Link href="/" aria-label="На главную Petrolero" className="petrolero-fixed-brand__link">
              <BrandLogo animated={false} variant="gold" />
            </Link>
          ) : <BrandLogo animated={!reducedMotion && phase < 3} variant="gold" />}
        </div>
        <header className="petrolero-fixed-actions-area">
          <nav className="petrolero-nav-actions" aria-label="Действия магазина">
            <div
              ref={searchWrapRef}
              className="petrolero-nav-search"
              data-open={searchOpen}
            >
              <form
                className="petrolero-nav-search-field"
                id="petrolero-inline-search"
                role="search"
                aria-label="Поиск по каталогу"
                inert={!searchOpen}
                onSubmit={handleSearch}
              >
                <label className="sr-only" htmlFor="petrolero-search-value">
                  Название моторного масла или вязкость
                </label>
                <input
                  id="petrolero-search-value"
                  ref={searchRef}
                  type="search"
                  autoComplete="off"
                  value={search}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSearch(value);
                    if (mode === "catalog") onSearchChange?.(value);
                  }}
                  tabIndex={searchOpen ? 0 : -1}
                  placeholder="Название масла или вязкость"
                />
                <svg className="petrolero-nav-search-outline" aria-hidden="true" focusable="false">
                  <rect className="petrolero-nav-search-glow" x="1.5" y="1.5" width="100%" height="100%" pathLength={100} />
                  <rect className="petrolero-nav-search-line" x="1.5" y="1.5" width="100%" height="100%" pathLength={100} />
                  <rect className="petrolero-nav-search-head" x="1.5" y="1.5" width="100%" height="100%" pathLength={100} />
                </svg>
              </form>
              <button
                type="button"
                className="petrolero-nav-button petrolero-nav-search-trigger"
                aria-label={searchOpen && search.trim() ? "Найти в каталоге" : searchOpen ? "Закрыть поиск" : "Открыть поиск"}
                aria-controls="petrolero-inline-search"
                aria-expanded={searchOpen}
                onClick={handleSearchTrigger}
              >
                <SearchIcon />
              </button>
            </div>
            <Link href="/account" className="petrolero-nav-button" aria-label="Личный кабинет">
              <AccountIcon />
            </Link>
            <button
              type="button"
              className="petrolero-nav-button petrolero-nav-cart"
              aria-label={mode === "catalog" ? `Корзина, товаров: ${cartCount}` : mode === "inner" ? "Открыть каталог и корзину" : "Корзина"}
              aria-expanded={panel === "cart"}
              onClick={handleCartClick}
            >
              <CartIcon />
              <span className="petrolero-nav-cart-count">{cartCount}</span>
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              className="petrolero-nav-button petrolero-nav-menu-button"
              aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
              aria-controls="petrolero-site-menu"
              aria-expanded={menuOpen}
              onClick={toggleMenu}
            >
              <svg viewBox="0 0 28 28" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" aria-hidden="true">
                <path d="M5 8H23M5 14H23M5 20H23" />
              </svg>
            </button>
          </nav>
        </header>
      </div>

      <button
        className="petrolero-nav-visibility-toggle"
        type="button"
        onClick={toggleNavVisibility}
        aria-label={navHidden ? "Показать навигацию" : "Скрыть навигацию"}
        aria-expanded={!navHidden}
        title={navHidden ? "Показать навигацию" : "Скрыть навигацию"}
        data-hidden={navHidden}
      >
        <svg
          className="petrolero-nav-visibility-chevron"
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 13L12 6L19 13M5 19L12 12L19 19" />
        </svg>
      </button>

      {panel && (
        <div className="petrolero-nav-dialog-backdrop" onClick={() => setPanel(null)}>
          <section
            className="petrolero-nav-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Корзина"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="petrolero-nav-dialog-top">
              <span>КОРЗИНА</span>
              <button type="button" onClick={() => setPanel(null)} aria-label="Закрыть">×</button>
            </div>
            <p>Перейдите в каталог, чтобы выбрать товары.</p>
          </section>
        </div>
      )}

      <MenuShowcase
        open={menuOpen}
        onClose={closeMenu}
        triggerRef={menuButtonRef}
      />
    </>
  );
}
