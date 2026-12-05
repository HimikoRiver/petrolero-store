"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import type { DemoPaymentProvider, DemoPaymentStatus } from "./types";
import "./test-payment.css";

const TEST_PAYMENT_LABELS: Record<DemoPaymentStatus, string> = {
  PENDING: "Ожидает теста",
  SUCCEEDED: "Тест успешен",
  CANCELED: "Тест отменён",
};

export default function TestPaymentControls({ orderId, status, provider }: { orderId: string; status: DemoPaymentStatus; provider: DemoPaymentProvider }) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<DemoPaymentStatus | null>(null);
  const [error, setError] = useState("");
  const displayed = status === "PENDING" ? confirmed ?? status : status;

  const hosted = provider === "YOOKASSA_TEST";

  async function submit(action: "SUCCEEDED" | "CANCELED" | "start" | "check") {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const endpoint = hosted ? "/yookassa-test" : "/test-payment";
      const response = await fetch("/api/account/demo-orders/" + encodeURIComponent(orderId) + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(hosted ? { action } : { result: action }),
      });
      const data = await response.json();
      if (response.status === 409) router.refresh();
      if (!response.ok || !["PENDING", "SUCCEEDED", "CANCELED"].includes(data.status) ||
        (!hosted && data.status !== action)) throw new Error(data.error || "Результат теста не сохранён.");
      if (hosted && action === "start" && data.status === "PENDING" && data.confirmationUrl) {
        window.location.assign(data.confirmationUrl);
        return;
      }
      setConfirmed(data.status);
      if (hosted && data.status === "PENDING") setError("Подтверждение тестовой оплаты ещё не получено.");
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
    <section className="pa-surface pt-test-payment" aria-label={hosted ? "Тест ЮKassa" : "Локальный тест оплаты"}>
      <div className="pa-surface__heading">
        <div><span className="pa-kicker">БЕЗ СПИСАНИЯ ДЕНЕГ</span><h3>{hosted ? "Тестовый магазин ЮKassa" : "Локальный тест оплаты"}</h3></div>
        <span className="pa-tag" role="status">{TEST_PAYMENT_LABELS[displayed]}</span>
      </div>
      <p>Проверяется только сценарий оплаты. Деньги не списываются, заказ продавцу не отправляется.</p>
      {displayed === "PENDING" && hosted && (
        <div className="pt-test-payment__actions">
          <GoldShimmerButton type="button" disabled={busy} onClick={() => void submit("start")}>
            Перейти в тестовую ЮKassa
          </GoldShimmerButton>
          <button type="button" className="pt-test-payment__cancel" disabled={busy} onClick={() => void submit("check")}>
            Проверить статус в ЮKassa
          </button>
        </div>
      )}
      {displayed === "PENDING" && !hosted && (
        <div className="pt-test-payment__actions">
          <GoldShimmerButton type="button" disabled={busy} onClick={() => void submit("SUCCEEDED")}>
            Имитировать успех
          </GoldShimmerButton>
          <button type="button" className="pt-test-payment__cancel" disabled={busy} onClick={() => void submit("CANCELED")}>
            Имитировать отмену
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
