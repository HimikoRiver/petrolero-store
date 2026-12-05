"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import type { DemoPaymentStatus } from "./types";
import "./test-payment.css";

const TEST_PAYMENT_LABELS: Record<DemoPaymentStatus, string> = {
  PENDING: "Ожидает теста",
  SUCCEEDED: "Тест успешен",
  CANCELED: "Тест отменён",
};

export default function TestPaymentControls({ orderId, status }: { orderId: string; status: DemoPaymentStatus }) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<DemoPaymentStatus | null>(null);
  const [error, setError] = useState("");
  const displayed = status === "PENDING" ? confirmed ?? status : status;

  async function simulate(result: "SUCCEEDED" | "CANCELED") {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/demo-orders/" + encodeURIComponent(orderId) + "/test-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ result }),
      });
      const data = await response.json();
      if (response.status === 409) router.refresh();
      if (!response.ok || data.status !== result) throw new Error(data.error || "Результат теста не сохранён.");
      setConfirmed(result);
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
    <section className="pa-surface pt-test-payment" aria-label="Локальный тест оплаты">
      <div className="pa-surface__heading">
        <div><span className="pa-kicker">БЕЗ СПИСАНИЯ ДЕНЕГ</span><h3>Локальный тест оплаты</h3></div>
        <span className="pa-tag" role="status">{TEST_PAYMENT_LABELS[displayed]}</span>
      </div>
      <p>Проверяется только сценарий оплаты. Деньги не списываются, заказ продавцу не отправляется.</p>
      {displayed === "PENDING" && (
        <div className="pt-test-payment__actions">
          <GoldShimmerButton type="button" disabled={busy} onClick={() => void simulate("SUCCEEDED")}>
            Имитировать успех
          </GoldShimmerButton>
          <button type="button" className="pt-test-payment__cancel" disabled={busy} onClick={() => void simulate("CANCELED")}>
            Имитировать отмену
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
