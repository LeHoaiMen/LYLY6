import type { Prisma } from "@prisma/client";

/**
 * Chọn rõ các scalar cần thiết để Prisma không SELECT cột `deletedAt`
 * khi migration xóa mềm chưa được áp dụng. Dùng cho mọi create/update
 * trả về Order/CustomerProfile.
 */
export const ORDER_SELECT = {
  id: true,
  orderCode: true,
  branchId: true,
  customerId: true,
  customerPhoneSuffix: true,
  createdById: true,
  orderType: true,
  deliveryType: true,
  status: true,
  paymentStatus: true,
  pickupAddress: true,
  scheduledAt: true,
  subtotal: true,
  deliveryFee: true,
  discount: true,
  totalAmount: true,
  paidAmount: true,
  debtAmount: true,
  notes: true,
  confirmedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.OrderSelect;

export const CUSTOMER_SELECT = {
  id: true,
  userId: true,
  phone: true,
  fullName: true,
  address: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CustomerProfileSelect;
