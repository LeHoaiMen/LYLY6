import { prisma } from "@/lib/db/prisma";
import { AuthError } from "@/lib/auth/rbac";
import { orderWhereForBranch } from "@/lib/auth/access-policies";
import { softDeleteReady } from "@/lib/db/soft-delete-compat";

/** Lưu trữ/khôi phục đơn bằng cột deletedAt. Không đụng dữ liệu tài chính hay giao nhận. */
export async function setOrderArchived(input: {
  id: string;
  branchId: string | undefined;
  actorId: string;
  archived: boolean;
  note?: string | null;
}) {
  const { id, branchId, actorId, archived, note } = input;
  const ready = await softDeleteReady();
  if (!ready) {
    throw new AuthError("Tính năng lưu trữ chưa sẵn sàng; cần áp dụng migration deletedAt", 503);
  }
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: orderWhereForBranch(id, branchId),
      select: { id: true, orderCode: true, branchId: true, deletedAt: true },
    });
    if (!order) throw new AuthError("Không tìm thấy đơn hàng", 404);
    if (archived && order.deletedAt) {
      throw new AuthError("Đơn hàng đã được lưu trữ", 409);
    }
    if (!archived && !order.deletedAt) {
      throw new AuthError("Đơn hàng không nằm trong danh sách đã lưu trữ", 409);
    }

    const updated = await tx.order.update({
      where: { id },
      data: { deletedAt: archived ? new Date() : null },
      select: { id: true, orderCode: true, deletedAt: true, branchId: true },
    });

    await tx.auditLog.create({
      data: {
        branchId: order.branchId,
        actorId,
        action: archived ? "ORDER_ARCHIVE" : "ORDER_RESTORE",
        entityType: "Order",
        entityId: order.id,
        oldData: { deletedAt: order.deletedAt?.toISOString() ?? null },
        newData: {
          deletedAt: updated.deletedAt?.toISOString() ?? null,
          orderCode: order.orderCode,
          note: note || null,
        },
      },
    });

    return updated;
  });
}
