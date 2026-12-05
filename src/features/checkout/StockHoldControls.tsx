"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DemoStockHold } from "./types";
import "./test-payment.css";

const LABELS = {
  ACTIVE: "Резерв активен",
  RELEASED: "Резерв снят",
  EXPIRED: "Срок резерва истёк",
} as const;

export default function StockHoldControls({ orderId, hold }: { orderId: string; hold: DemoStockHold }) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DemoStockHold["status"] | null>(null);
  const [error, setError] = useState("");
  const displayed = hold.status === "ACTIVE" ? result ?? hold.status : hold.status;

  useEffect(() => {
    if (displayed !== "ACTIVE") return;
    const timeout = setTimeout(() => {
      setResult(current => current ?? "EXPIRED");
    }, Math.max(0, Date.parse(hold.expiresAt) - Date.now()));
    return () => clearTimeout(timeout);
  }, [displayed, hold.expiresAt]);

  async function release() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/demo-orders/" + encodeURIComponent(orderId) + "/stock-hold", {
        method: "POST", cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || (data.status !== "RELEASED" && data.status !== "EXPIRED")) {
        throw new Error(data.error || "Не удалось снять тестовый резерв.");
      }
      setResult(data.status);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error && failure.name !== "TypeError"
        ? failure.message : "Не удалось связаться с сервером. Повторите попытку.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="pa-surface pt-test-payment" aria-label="Тестовый резерв товара">
      <div className="pa-surface__heading">
        <div><span className="pa-kicker">БЕЗ ОПЛАТЫ</span><h3>Тестовый резерв товара</h3></div>
        <span className="pa-tag" role="status">{LABELS[displayed]}</span>
      </div>
      <p>Пока резерв активен, товар недоступен для другой тестовой заявки. Оплата и отгрузка не выполняются.</p>
      {displayed === "ACTIVE" && (
        <div className="pt-test-payment__actions">
          <button type="button" className="pt-test-payment__cancel" disabled={busy} onClick={() => void release()}>
            {busy ? "Снимаем резерв…" : "Снять резерв"}
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
