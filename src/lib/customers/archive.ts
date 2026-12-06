import { prisma } from "@/lib/db/prisma";
import { AuthError } from "@/lib/auth/rbac";
import { customerWhereForBranch } from "@/lib/auth/access-policies";
import { softDeleteReady } from "@/lib/db/soft-delete-compat";

/** Lưu trữ/khôi phục hồ sơ khách hàng. Không đụng User, Order hay giao dịch. */
export async function setCustomerArchived(input: {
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
    const customer = await tx.customerProfile.findFirst({
      where: customerWhereForBranch(id, branchId, true),
      select: { id: true, fullName: true, deletedAt: true },
    });
    if (!customer) throw new AuthError("Không tìm thấy khách hàng", 404);
    if (archived && customer.deletedAt) {
      throw new AuthError("Khách hàng đã được lưu trữ", 409);
    }
    if (!archived && !customer.deletedAt) {
      throw new AuthError("Khách hàng không nằm trong danh sách đã lưu trữ", 409);
    }

    const updated = await tx.customerProfile.update({
      where: { id },
      data: { deletedAt: archived ? new Date() : null },
      select: { id: true, fullName: true, deletedAt: true },
    });

    await tx.auditLog.create({
      data: {
        branchId: branchId ?? null,
        actorId,
        action: archived ? "CUSTOMER_ARCHIVE" : "CUSTOMER_RESTORE",
        entityType: "CustomerProfile",
        entityId: customer.id,
        oldData: { deletedAt: customer.deletedAt?.toISOString() ?? null },
        newData: {
          deletedAt: updated.deletedAt?.toISOString() ?? null,
          fullName: customer.fullName,
          note: note || null,
        },
      },
    });

    return updated;
  });
}
