export type DemoPaymentProvider = "LOCAL" | "YOOKASSA_TEST";

export type DemoPaymentStatus = "PENDING" | "SUCCEEDED" | "CANCELED";

export type DemoOrderLine = {
  id: string;
  productId: string;
  sku: string;
  title: string;
  image: string | null;
  quantity: number;
  unitPriceKopecks: number;
  lineTotalKopecks: number;
};

export type DemoStockHold = {
  status: "ACTIVE" | "RELEASED" | "EXPIRED";
  expiresAt: string;
};

export type DemoOrder = {
  id: string;
  reference: string;
  recipient: string;
  phone: string;
  city: string;
  street: string;
  apartment: string | null;
  postalCode: string | null;
  note: string | null;
  subtotalKopecks: number;
  testPaymentStatus?: DemoPaymentStatus | null;
  testPaymentProvider?: DemoPaymentProvider | null;
  stockHold?: DemoStockHold | null;
  createdAt: string;
  items: DemoOrderLine[];
};
