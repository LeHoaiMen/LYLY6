import type { Prisma } from "@prisma/client";
import { AuthError } from "./errors";

type BranchActor = {
  role: "ADMIN" | "MANAGER" | "STAFF" | "SHIPPER" | "CUSTOMER";
  branchId: string | null;
};

type PaymentActor = {
  role: BranchActor["role"];
};

export function getBranchScope(user: BranchActor): string | undefined {
  if (user.role === "ADMIN") return undefined;
  if (!user.branchId) {
    throw new AuthError("Tài khoản chưa được phân công chi nhánh", 403);
  }
  return user.branchId;
}

/**
 * Helper cũ: chỉ ràng buộc id + chi nhánh, KHÔNG lọc deletedAt.
 * Dùng cho tra cứu chi tiết Admin (vẫn xem được đơn đã lưu trữ).
 */
export function orderWhereForBranch(
  orderId: string,
  branchId: string | undefined
): Prisma.OrderWhereInput {
  return { id: orderId, ...(branchId ? { branchId } : {}) };
}

/** Dùng cho mọi thao tác ghi trên Order: tuyệt đối không đụng đơn đã lưu trữ. */
export function activeOrderWhereForBranch(
  orderId: string,
  branchId: string | undefined
): Prisma.OrderWhereInput {
  return { ...orderWhereForBranch(orderId, branchId), deletedAt: null };
}

export function assertOrderDetailRole(user: Pick<BranchActor, "role">): void {
  if (!["ADMIN", "MANAGER", "STAFF"].includes(user.role)) {
    throw new AuthError("Không có quyền xem chi tiết đơn hàng", 403);
  }
}

export function deliveryTasksWhereForActor(
  user: BranchActor & { id: string },
  includeDeleted = false
): Prisma.DeliveryTaskWhereInput {
  const branchId = getBranchScope(user);
  const activeOrder = includeDeleted ? {} : { deletedAt: null };

  if (user.role === "SHIPPER") {
    return {
      shipperId: user.id,
      ...(branchId ? { order: { branchId, ...activeOrder } } : {}),
    };
  }
  if (user.role === "ADMIN") {
    return includeDeleted ? {} : { order: activeOrder };
  }
  if (user.role === "MANAGER" || user.role === "STAFF") {
    return { order: { branchId, ...activeOrder } };
  }

  throw new AuthError("Không có quyền xem nhiệm vụ giao nhận", 403);
}

export function customerProfilesWhereForBranch(
  branchId: string | undefined,
  includeDeleted = false
): Prisma.CustomerProfileWhereInput {
  const activeOrder = includeDeleted ? {} : { deletedAt: null };
  return {
    ...(branchId
      ? { orders: { some: { branchId, ...activeOrder } } }
      : {}),
    ...(includeDeleted ? {} : { deletedAt: null }),
  };
}

export function customerWhereForBranch(
  customerId: string,
  branchId: string | undefined,
  includeDeleted = false
): Prisma.CustomerProfileWhereInput {
  return { id: customerId, ...customerProfilesWhereForBranch(branchId, includeDeleted) };
}

export function ordersWhereForBranch(
  branchId: string | undefined,
  includeDeleted = false
): Prisma.OrderWhereInput {
  return {
    ...(branchId ? { branchId } : {}),
    ...(includeDeleted ? {} : { deletedAt: null }),
  };
}

export function assertPaymentRoleAllowed(user: PaymentActor): void {
  if (!["ADMIN", "MANAGER", "STAFF"].includes(user.role)) {
    throw new AuthError("Vai trò này không được phép truy cập thanh toán", 403);
  }
}
