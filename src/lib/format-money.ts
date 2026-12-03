const currency = new Intl.NumberFormat("ru-RU", {
  style: "currency", currency: "RUB", minimumFractionDigits: 0, maximumFractionDigits: 2,
});

/** All amounts stay in integer kopecks until display. Never round away money. */
export function formatMoney(kopecks: number): string {
  return currency.format(kopecks / 100);
}
