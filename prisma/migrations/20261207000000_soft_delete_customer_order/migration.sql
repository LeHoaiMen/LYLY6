-- Xóa mềm cho Order và CustomerProfile.
-- Chỉ ADD COLUMN nullable + index; không DROP, không backfill, không xóa dữ liệu.
-- NULL = bản ghi đang hoạt động, nên mọi dữ liệu hiện tại giữ nguyên trạng thái.

ALTER TABLE "Order" ADD COLUMN "deletedAt" TIMESTAMPTZ(6);
ALTER TABLE "CustomerProfile" ADD COLUMN "deletedAt" TIMESTAMPTZ(6);

CREATE INDEX "Order_branchId_deletedAt_createdAt_idx" ON "Order"("branchId", "deletedAt", "createdAt");
CREATE INDEX "Order_customerId_deletedAt_createdAt_idx" ON "Order"("customerId", "deletedAt", "createdAt");
CREATE INDEX "CustomerProfile_deletedAt_idx" ON "CustomerProfile"("deletedAt");
