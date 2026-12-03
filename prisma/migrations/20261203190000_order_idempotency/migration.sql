-- Nullable fields preserve existing historic order snapshots.
ALTER TABLE "demo_order" ADD COLUMN "idempotencyKey" TEXT;
ALTER TABLE "demo_order" ADD COLUMN "requestHash" TEXT;
CREATE UNIQUE INDEX "demo_order_userId_idempotencyKey_key"
  ON "demo_order"("userId", "idempotencyKey");
