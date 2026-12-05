-- Optional local simulator state; no existing order is relabeled or charged.
CREATE TYPE "DemoPaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'CANCELED');
ALTER TABLE "demo_order" ADD COLUMN "testPaymentStatus" "DemoPaymentStatus";
