CREATE TYPE "OrderProcessingStatus" AS ENUM ('WAITING_FOR_WASH', 'WASHING', 'WASHED', 'DRYING', 'DRIED', 'COMPLETED');

ALTER TABLE "CustomerProfile" ALTER COLUMN "phone" DROP NOT NULL;
ALTER TABLE "Order" ADD COLUMN "customerPhoneSuffix" VARCHAR(3);
ALTER TABLE "Service" ADD COLUMN "requiresDrying" BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE "OrderItem" ADD COLUMN "requiresDrying" BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE "OrderProcessing" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "status" "OrderProcessingStatus" NOT NULL DEFAULT 'WAITING_FOR_WASH',
  "requiresDrying" BOOLEAN NOT NULL DEFAULT TRUE,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  "updatedById" TEXT,
  CONSTRAINT "OrderProcessing_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderProcessingHistory" (
  "id" TEXT NOT NULL,
  "processingId" TEXT NOT NULL,
  "fromStatus" "OrderProcessingStatus",
  "toStatus" "OrderProcessingStatus" NOT NULL,
  "changedById" TEXT NOT NULL,
  "note" TEXT,
  "isPublic" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderProcessingHistory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrderProcessing_orderId_key" ON "OrderProcessing"("orderId");
CREATE INDEX "OrderProcessing_status_updatedAt_idx" ON "OrderProcessing"("status", "updatedAt");
CREATE INDEX "OrderProcessingHistory_processingId_createdAt_idx" ON "OrderProcessingHistory"("processingId", "createdAt");

ALTER TABLE "OrderProcessing" ADD CONSTRAINT "OrderProcessing_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderProcessing" ADD CONSTRAINT "OrderProcessing_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderProcessingHistory" ADD CONSTRAINT "OrderProcessingHistory_processingId_fkey" FOREIGN KEY ("processingId") REFERENCES "OrderProcessing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderProcessingHistory" ADD CONSTRAINT "OrderProcessingHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerPhoneSuffix_format_check" CHECK ("customerPhoneSuffix" IS NULL OR "customerPhoneSuffix" ~ '^[0-9]{3}$');
CREATE INDEX "Order_customerPhoneSuffix_idx" ON "Order"("customerPhoneSuffix");
