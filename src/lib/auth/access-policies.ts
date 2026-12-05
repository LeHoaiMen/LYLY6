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

export function orderWhereForBranch(
  orderId: string,
  branchId: string | undefined
): Prisma.OrderWhereInput {
  return { id: orderId, ...(branchId ? { branchId } : {}) };
}

export function assertOrderDetailRole(user: Pick<BranchActor, "role">): void {
  if (!["ADMIN", "MANAGER", "STAFF"].includes(user.role)) {
    throw new AuthError("Không có quyền xem chi tiết đơn hàng", 403);
  }
}

export function deliveryTasksWhereForActor(
  user: BranchActor & { id: string }
): Prisma.DeliveryTaskWhereInput {
  const branchId = getBranchScope(user);

  if (user.role === "SHIPPER") {
    return {
      shipperId: user.id,
      ...(branchId ? { order: { branchId } } : {}),
    };
  }
  if (user.role === "ADMIN") return {};
  if (user.role === "MANAGER" || user.role === "STAFF") {
    return { order: { branchId } };
  }

  throw new AuthError("Không có quyền xem nhiệm vụ giao nhận", 403);
}

export function customerProfilesWhereForBranch(
  branchId: string | undefined
): Prisma.CustomerProfileWhereInput {
  return branchId ? { orders: { some: { branchId } } } : {};
}

export function ordersWhereForBranch(
  branchId: string | undefined
): Prisma.OrderWhereInput {
  return branchId ? { branchId } : {};
}

export function assertPaymentRoleAllowed(user: PaymentActor): void {
  if (!["ADMIN", "MANAGER", "STAFF"].includes(user.role)) {
    throw new AuthError("Vai trò này không được phép truy cập thanh toán", 403);
  }
}
