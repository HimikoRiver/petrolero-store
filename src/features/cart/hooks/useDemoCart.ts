"use client";
import { CART_LIMITS } from "@/features/cart/limits";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { CartLine } from "../types";
export type CartProduct = { id: string; priceKopecks: number | null; stockQuantity?: number; isDemo?: boolean };
const KEY = "petrolero-demo-cart";
const empty: CartLine[] = [];
let lines: CartLine[] = empty;
let ready = false;
const readySnapshot = () => ready;
const serverReadySnapshot = () => false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());
function read() {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    const counts = new Map<string, number>();
    let total = 0;
    if (Array.isArray(value)) for (const item of value) {
      if (!item || typeof item.id !== "string" || !Number.isInteger(item.quantity) || item.quantity <= 0) continue;
      if (!counts.has(item.id) && counts.size >= CART_LIMITS.lines) continue;
      const previous = counts.get(item.id) ?? 0;
      const quantity = Math.min(CART_LIMITS.perProduct - previous, item.quantity, CART_LIMITS.units - total);
      if (quantity > 0) { counts.set(item.id, previous + quantity); total += quantity; }
    }
    lines = [...counts].map(([id, quantity]) => ({id, quantity}));
  } catch { /* Preserve the in-memory cart when browser storage is unavailable. */ }
  ready = true;
}
function onStorage(event: StorageEvent) { if (event.key === KEY || event.key === null) {read();notify();} }
function subscribe(listener: () => void) {
  if (!listeners.size) {
    read();
    window.addEventListener("storage", onStorage);
  }
  listeners.add(listener);
  return () => {listeners.delete(listener);if (!listeners.size) window.removeEventListener("storage", onStorage);};
}
function write(next: CartLine[]) {
  lines = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* in-memory cart remains usable */ }
  notify();
}
const snapshot = () => lines;
const serverSnapshot = () => empty;
const limitFor = (p: CartProduct) => p.isDemo ? CART_LIMITS.perProduct : Math.min(CART_LIMITS.perProduct, Math.max(0, p.stockQuantity ?? 0));
export function useCartCount() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot).reduce((sum,line)=>sum+line.quantity,0);
}
export default function useDemoCart(products: readonly CartProduct[], completeCatalog = false) {
  const saved = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const cartHydrated = useSyncExternalStore(subscribe, readySnapshot, serverReadySnapshot);
  const cartLines = useMemo(() => saved.flatMap(line => {
    const product = products.find(p=>p.id===line.id);
    const quantity = product ? Math.min(line.quantity, limitFor(product)) : 0;
    return quantity > 0 ? [{...line,quantity}] : [];
  }), [saved, products]);
  useEffect(() => {
    if (!cartHydrated || !completeCatalog) return;
    const next = lines.flatMap(line => {
      const product = products.find(item => item.id === line.id);
      const quantity = product && product.priceKopecks !== null ? Math.min(line.quantity, limitFor(product)) : 0;
      return quantity > 0 ? [{ id: line.id, quantity }] : [];
    });
    if (JSON.stringify(next) !== JSON.stringify(lines)) write(next);
  }, [products, cartHydrated, completeCatalog, saved]);
  const updateQuantity = (id: string, delta: number) => {
    const product = products.find(p=>p.id===id);
    if (!product || !Number.isInteger(delta)) return false;
    // Read the latest store so repeated actions before a render cannot lose updates.
    const current = Math.min(lines.find(l=>l.id===id)?.quantity ?? 0, limitFor(product));
    const remaining = CART_LIMITS.units - lines.reduce((sum,l)=>sum+(l.id===id?0:l.quantity),0);
    const quantity = Math.min(limitFor(product), remaining, Math.max(0,current+delta));
    if ((!current && lines.length >= CART_LIMITS.lines) || current === quantity) return false;
    write([...lines.filter(l=>l.id!==id), ...(quantity ? [{id,quantity}] : [])]);
    return true;
  };
  return {cartLines, cartCount:cartLines.reduce((s,l)=>s+l.quantity,0),
    cartTotal:cartLines.reduce((s,l)=>s+(products.find(p=>p.id===l.id)?.priceKopecks??0)*l.quantity,0),
    cartHydrated, updateQuantity, clearCart:()=>write([])};
}
