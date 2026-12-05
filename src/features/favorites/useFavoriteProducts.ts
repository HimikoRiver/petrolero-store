"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from "react";
import { authClient } from "@/lib/auth-client";
import type { CatalogProduct } from "@/features/catalog/data/catalogData";
import { MAX_FAVORITES } from "./favoriteLimits";

const GUEST_KEY = "petrolero-demo-favorites";
const LOCAL_EVENT = "petrolero:favorites-changed";


type FavoritesState = {
  ids: string[];
  ready: boolean;
  saving: boolean;
  error: string | null;
};

const initialState: FavoritesState = {
  ids: [],
  ready: false,
  saving: false,
  error: null,
};

function sanitize(value: unknown, validIds: ReadonlySet<string>): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string =>
    typeof id === "string" && validIds.has(id),
  ))];
}

function readGuest(validIds: ReadonlySet<string>, fallback: string[] = []): string[] {
  try {
    return sanitize(JSON.parse(localStorage.getItem(GUEST_KEY) || "[]") as unknown, validIds);
  } catch {
    return fallback;
  }
}

function writeGuest(ids: string[]) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(ids));
    window.dispatchEvent(new Event(LOCAL_EVENT));
  } catch {
    // Favorites still work for this session when storage is restricted.
  }
}

async function requestFavorites(method: "GET" | "POST" | "DELETE", validIds: ReadonlySet<string>, payload?: unknown) {
  const response = await fetch("/api/account/favorites", {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) throw new Error("Синхронизация избранного недоступна.");
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("ids" in data)) {
    throw new Error("Неожиданный ответ сервера.");
  }
  return sanitize((data as { ids: unknown }).ids, validIds);
}

/**
 * Guest favorites are device-local. After login they are merged once into
 * the user's list, which is subsequently owned only by PostgreSQL.
 * Never write account favorites into the shared guest storage key.
 */
export default function useFavoriteProducts(products: readonly Pick<CatalogProduct, "id" | "published">[], guestOnly = false) {
  const validIds = useMemo(() => new Set(products.filter(p => p.published).map(p => p.id)), [products]);
  const { data: session, isPending } = authClient.useSession();
  const ownerId = guestOnly ? null : session?.user?.id ?? null;
  const waitingForSession = !guestOnly && isPending;
  const ownerKey = waitingForSession ? undefined : ownerId;
  const [storedState, setStoredState] = useState<{ owner: string | null | undefined; value: FavoritesState }>({ owner: undefined, value: initialState });
  // Mask the previous account immediately, before the loading effect runs.
  const state = storedState.owner === ownerKey ? storedState.value : initialState;
  const setState = useCallback((update: SetStateAction<FavoritesState>) => {
    setStoredState(current => ({
      owner: ownerKey,
      value: typeof update === "function"
        ? update(current.owner === ownerKey ? current.value : initialState)
        : update,
    }));
  }, [ownerKey]);
  const [attempt, setAttempt] = useState(0);
  const savingRef = useRef(false);
  const generation = useRef({ value: 0 });
  const ownerRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const requestCounter = generation.current;
    generation.current.value++;
    ownerRef.current = waitingForSession ? undefined : ownerId;
    savingRef.current = false;
    const load = async () => {
      // Start outside the effect's synchronous phase and discard superseded owners.
      await Promise.resolve();
      if (cancelled) return;
      setState(initialState);
      if (waitingForSession) return;
      if (!ownerId) {
        setState({ ids: readGuest(validIds), ready: true, saving: false, error: null });
        return;
      }
      const localGuestIds = readGuest(validIds);
      try {
        let ids = await requestFavorites("GET", validIds);
        for (let offset = 0; offset < localGuestIds.length; offset += MAX_FAVORITES) {
          if (cancelled || ownerRef.current !== ownerId) return;
          ids = await requestFavorites("POST", validIds, {
            ids: localGuestIds.slice(offset, offset + MAX_FAVORITES), ownerId, merge: true,
          });
        }

        if (cancelled || ownerRef.current !== ownerId) return;
        const remaining = localGuestIds.filter(id => !ids.includes(id));
        // Never discard guest selections that did not fit in the account.
        if (localGuestIds.length) {
          writeGuest(remaining);
        }
        setState({ ids, ready: true, saving: false, error: remaining.length
          ? "Избранное заполнено. Часть гостевого списка сохранена в браузере. Удалите лишние товары и нажмите «Повторить»."
          : null });
      } catch {
        if (cancelled || ownerRef.current !== ownerId) return;
        setState({
          ids: [], ready: false, saving: false,
          error: "Не удалось загрузить избранное из аккаунта. Повторите попытку.",
        });
      }
    };

    void load();
    return () => { cancelled = true; requestCounter.value++; };
  }, [ownerId, waitingForSession, attempt, validIds, setState]);

  // Update an already open tab after a second device/tab saved new items.
  useEffect(() => {
    if (waitingForSession || !state.ready || state.saving) return;
    let disposed = false;
    let refreshVersion = 0;
    const refresh = async () => {
      const version = ++refreshVersion;
      const requestGeneration = generation.current.value;
      if (!ownerId) {
        setState((current) => ({ ...current, ids: readGuest(validIds) }));
        return;
      }
      try {
        const ids = await requestFavorites("GET", validIds);
        if (!disposed && version === refreshVersion && requestGeneration === generation.current.value && ownerRef.current === ownerId && !savingRef.current) {
          setState((current) => ({ ...current, ids, error: null }));
        }
      } catch {
        // Keep the last successful list; a refresh failure is non-destructive.
      }
    };

    const onFocus = () => { void refresh(); };
    const onStorage = (event: StorageEvent) => {
      if (!ownerId && event.key === GUEST_KEY) void refresh();
    };
    const onGuestChange = () => {
      if (!ownerId) void refresh();
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    window.addEventListener(LOCAL_EVENT, onGuestChange);
    return () => {
      disposed = true;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(LOCAL_EVENT, onGuestChange);
    };
  }, [ownerId, state.ready, state.saving, waitingForSession, validIds, setState]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const toggle = useCallback(async (productId: string): Promise<boolean | null> => {
    if (!validIds.has(productId) || !state.ready || savingRef.current ||
        ownerRef.current !== ownerId) return null;

    const requestGeneration = ++generation.current.value;
    const currentIds = ownerId ? state.ids : readGuest(validIds, state.ids);
    const has = currentIds.includes(productId);
    if (!has && currentIds.length >= MAX_FAVORITES) {
      setState(current => ({ ...current, error: "В избранном можно сохранить не больше 100 товаров." }));
      return null;
    }
    const next = has
      ? currentIds.filter((id) => id !== productId)
      : [...currentIds, productId];

    if (!ownerId) {
      setState((current) => ({ ...current, ids: next, error: null }));
      writeGuest(next);
      return !has;
    }

    savingRef.current = true;
    setState((current) => ({ ...current, ids: next, saving: true, error: null }));
    try {
      const ids = await requestFavorites(has ? "DELETE" : "POST", validIds, {
        id: productId, ownerId,
      });
      if (ownerRef.current === ownerId && requestGeneration === generation.current.value) {
        setState({ ids, ready: true, saving: false, error: null });
      }
      return !has;
    } catch {
      // A request can succeed on the server even when its response is lost:
      // restore from the authoritative list rather than blindly reverting.
      let ids = state.ids;
      try { ids = await requestFavorites("GET", validIds); } catch { /* keep previous list */ }
      if (ownerRef.current === ownerId && requestGeneration === generation.current.value) {
        setState({
          ids, ready: true, saving: false,
          error: "Не удалось сохранить избранное. Попробуйте ещё раз.",
        });
      }
      return null;
    } finally {
      if (ownerRef.current === ownerId && requestGeneration === generation.current.value) savingRef.current = false;
    }
  }, [ownerId, state.ready, state.ids, validIds, setState]);

  return {
    favoriteIds: state.ids,
    favoritesReady: state.ready,
    favoritesSaving: state.saving,
    favoritesError: state.error,
    toggleFavoriteId: toggle,
    retryFavorites: retry,
  };
}
