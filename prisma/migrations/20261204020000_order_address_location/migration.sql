CREATE TYPE "AddressLocationSource" AS ENUM ('SEARCH', 'PIN_DRAG', 'GPS', 'MANUAL');

CREATE TABLE "OrderAddress" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "addressType" "DeliveryTaskType" NOT NULL,
    "fullAddress" TEXT NOT NULL,
    "street" TEXT,
    "ward" TEXT,
    "city" TEXT,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "locationNotes" TEXT,
    "source" "AddressLocationSource" NOT NULL DEFAULT 'SEARCH',
    "gpsAccuracyMeters" DECIMAL(8,2),
    "confirmedAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "OrderAddress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrderAddress_orderId_addressType_key"
ON "OrderAddress"("orderId", "addressType");

CREATE INDEX "OrderAddress_orderId_idx" ON "OrderAddress"("orderId");

ALTER TABLE "OrderAddress"
ADD CONSTRAINT "OrderAddress_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
