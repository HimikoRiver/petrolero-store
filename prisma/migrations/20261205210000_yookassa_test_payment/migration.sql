CREATE TYPE "DemoPaymentProvider" AS ENUM ('LOCAL', 'YOOKASSA_TEST');
ALTER TABLE "demo_order"
  ADD COLUMN "testPaymentProvider" "DemoPaymentProvider",
  ADD COLUMN "testProviderPaymentId" TEXT,
  ADD COLUMN "testProviderStartedAt" TIMESTAMP(3);
UPDATE "demo_order" SET "testPaymentProvider" = 'LOCAL' WHERE "testPaymentStatus" IS NOT NULL;
CREATE UNIQUE INDEX "demo_order_testProviderPaymentId_key" ON "demo_order"("testProviderPaymentId");
