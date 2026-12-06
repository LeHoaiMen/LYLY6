-- Bằng chứng xác nhận vị trí: nonce bền vững, chống replay trên nhiều instance.
-- Migration additive, không đụng dữ liệu đơn hàng/địa chỉ cũ.

CREATE TABLE "LocationConfirmationNonce" (
    "id" TEXT NOT NULL,
    "nonceHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookingSessionId" TEXT NOT NULL,
    "addressType" "DeliveryTaskType" NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "fullAddress" TEXT NOT NULL,
    "locationNotes" TEXT,
    "source" "AddressLocationSource" NOT NULL,
    "gpsAccuracyMeters" DECIMAL(8,2),
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "consumedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LocationConfirmationNonce_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LocationConfirmationNonce_nonceHash_key"
ON "LocationConfirmationNonce"("nonceHash");

CREATE INDEX "LocationConfirmationNonce_userId_bookingSessionId_idx"
ON "LocationConfirmationNonce"("userId", "bookingSessionId");

CREATE INDEX "LocationConfirmationNonce_userId_bookingSessionId_addressTy_idx"
ON "LocationConfirmationNonce"("userId", "bookingSessionId", "addressType", "consumedAt");

CREATE INDEX "LocationConfirmationNonce_expiresAt_idx"
ON "LocationConfirmationNonce"("expiresAt");

ALTER TABLE "LocationConfirmationNonce"
ADD CONSTRAINT "LocationConfirmationNonce_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
