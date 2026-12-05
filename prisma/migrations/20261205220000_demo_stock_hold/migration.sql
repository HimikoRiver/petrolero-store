-- Optional test holds. The physical stock on product is not decremented.
CREATE TABLE "demo_stock_hold" (
    "orderId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "releasedAt" TIMESTAMP(3),
    CONSTRAINT "demo_stock_hold_pkey" PRIMARY KEY ("orderId"),
    CONSTRAINT "demo_stock_hold_valid_window" CHECK ("expiresAt" > "createdAt")
);

CREATE TABLE "demo_stock_hold_line" (
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "demo_stock_hold_line_pkey" PRIMARY KEY ("orderId", "productId"),
    CONSTRAINT "demo_stock_hold_line_positive_quantity" CHECK ("quantity" > 0)
);

CREATE INDEX "demo_stock_hold_expiresAt_releasedAt_idx" ON "demo_stock_hold"("expiresAt", "releasedAt");
CREATE INDEX "demo_stock_hold_line_productId_idx" ON "demo_stock_hold_line"("productId");
ALTER TABLE "demo_stock_hold" ADD CONSTRAINT "demo_stock_hold_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "demo_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "demo_stock_hold_line" ADD CONSTRAINT "demo_stock_hold_line_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "demo_stock_hold"("orderId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "demo_stock_hold_line" ADD CONSTRAINT "demo_stock_hold_line_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
