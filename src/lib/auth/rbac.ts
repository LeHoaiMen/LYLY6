import { prisma } from "@/lib/db/prisma";
import { getSessionFromCookies } from "./session";
import { AuthError } from "./errors";
import type { RoleCode } from "./login-redirect";

export { AuthError } from "./errors";
export type { RoleCode } from "./login-redirect";

export interface AuthenticatedUser {
  id: string;
  username: string | null;
  phone: string | null;
  fullName: string;
  role: RoleCode;
  branchId: string | null;
  customerProfileId: string | null;
  mustChangePassword: boolean;
  permissions: string[];
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const session = await getSessionFromCookies();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      username: true,
      phone: true,
      fullName: true,
      branchId: true,
      isActive: true,
      mustChangePassword: true,
      role: {
        select: {
          code: true,
          permissions: {
            select: {
              permission: { select: { code: true } },
            },
          },
        },
      },
      customerProfile: {
        select: { id: true },
      },
    },
  });

  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    username: user.username,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role.code as RoleCode,
    branchId: user.branchId,
    customerProfileId: user.customerProfile?.id ?? null,
    mustChangePassword: user.mustChangePassword,
    permissions: user.role.permissions.map((rp) => rp.permission.code),
  };
}

export async function requireAuth(options: {
  allowMustChangePassword?: boolean;
} = {}): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Chưa đăng nhập hoặc phiên đã hết hạn", 401);
  }
  if (user.mustChangePassword && !options.allowMustChangePassword) {
    throw new AuthError("Vui lòng đổi mật khẩu trước khi tiếp tục", 403);
  }
  return user;
}

export async function requireRole(
  allowedRoles: RoleCode[]
): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("Không có quyền thực hiện thao tác này", 403);
  }
  return user;
}

export async function requirePermission(
  permissionCode: string
): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (!user.permissions.includes(permissionCode)) {
    throw new AuthError("Thiếu quyền truy cập: " + permissionCode, 403);
  }
  return user;
}

export async function assertCustomerOwnsOrder(
  orderId: string,
  customerProfileId: string | null
) {
  if (!customerProfileId) {
    throw new AuthError("Không tìm thấy hồ sơ khách hàng", 403);
  }
  const order = await prisma.order.findFirst({
    where: { id: orderId, customerId: customerProfileId },
    select: { id: true },
  });
  if (!order) {
    throw new AuthError("Không tìm thấy đơn hàng hoặc không có quyền xem", 403);
  }
  return order;
}

