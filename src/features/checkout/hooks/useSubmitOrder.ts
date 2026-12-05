"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CartLine } from "@/features/cart/types";
import type { CheckoutContact } from "./useCheckoutForm";

async function attemptKey(ownerId: string, payload: unknown) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(payload)));
  const fingerprint = Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");
  const storageKey = "petrolero-checkout-attempt:" + ownerId;
  try {
    const previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    if (previous?.fingerprint === fingerprint && typeof previous.key === "string") return previous.key as string;
  } catch { /* Storage is optional; the in-memory attempt still protects retries. */ }
  const key = crypto.randomUUID();
  try { sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, key })); } catch { /* optional */ }
  return key;
}

export default function useSubmitOrder(ownerId: string | null, clearCart: () => void) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);

  const submitOrder = async (form: CheckoutContact, lines: CartLine[], expectedSubtotalKopecks: number, testPayment: boolean) => {
    if (!ownerId || !lines.length || request.current) return;
    const abort = new AbortController();
    request.current = abort;
    setPending(true);
    setError("");
    try {
      const payload = { ...form, ownerId, expectedSubtotalKopecks, ...(testPayment ? { testPayment: true } : {}), lines: [...lines].sort((a, b) => a.id.localeCompare(b.id)) };
      const serialized = JSON.stringify(payload);
      if (attempt.current?.payload !== serialized) {
        attempt.current = { payload: serialized, key: await attemptKey(ownerId, payload) };
      }
      if (abort.signal.aborted) return;
      const response = await fetch("/api/account/demo-orders", {
        method: "POST", cache: "no-store", credentials: "same-origin", signal: abort.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, idempotencyKey: attempt.current.key }),
      });
      const data = await response.json();
      if (!mounted.current || abort.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 409) router.refresh();
        throw new Error(data.error || "Не удалось сохранить заявку.");
      }
      clearCart();
      try { sessionStorage.removeItem("petrolero-checkout-attempt:" + ownerId); } catch { /* optional */ }
      router.push("/account/orders/" + encodeURIComponent(data.order.id));
      router.refresh();
    } catch (failure) {
      if (mounted.current && !abort.signal.aborted) {
        setError(failure instanceof Error && failure.name !== "TypeError" ? failure.message
          : "Не удалось связаться с сервером. Повторите попытку — заявка не будет продублирована.");
      }
    } finally {
      request.current = null;
      if (mounted.current) setPending(false);
    }
  };
  return { pending, error, submitOrder };
}
