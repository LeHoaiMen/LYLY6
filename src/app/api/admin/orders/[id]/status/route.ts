import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requirePermission, AuthError } from "@/lib/auth/rbac";
import {
  activeOrderWhereForBranch,
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { softDeleteReady } from "@/lib/db/soft-delete-compat";
import { ORDER_SELECT } from "@/lib/db/record-select";
import { apiErrorMessage } from "@/lib/db/error-message";
import { z } from "zod";

const statusSchema = z.object({
  status: z.enum([
    "PENDING_CONFIRMATION",
    "CONFIRMED",
    "RECEIVED",
    "READY",
    "DELIVERING",
    "COMPLETED",
    "CANCELLED",
  ]),
  note: z.string().trim().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("order:update_status");
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = statusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Trạng thái không hợp lệ" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findFirst({
        where: ready
          ? activeOrderWhereForBranch(id, branchId)
          : orderWhereForBranch(id, branchId),
        select: { id: true, status: true },
      });

      if (!existing) {
        throw new AuthError("Không tìm thấy đơn hàng", 404);
      }

      // Tuyệt đối không thay đổi paymentStatus / paidAmount khi đổi trạng thái (BR-09)
      return tx.order.update({
        where: { id },
        data: {
          status: parsed.data.status,
          statusHistory: {
            create: {
              fromStatus: existing.status,
              toStatus: parsed.data.status,
              changedById: user.id,
              note: parsed.data.note,
            },
          },
        },
        select: ORDER_SELECT,
      });
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[orders/status] update failed:", err);
    return NextResponse.json(
      { error: apiErrorMessage(err, "Không thể cập nhật trạng thái") },
      { status: 500 }
    );
  }
}
