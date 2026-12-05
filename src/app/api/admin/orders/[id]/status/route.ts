import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requirePermission, AuthError } from "@/lib/auth/rbac";
import {
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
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
        where: orderWhereForBranch(id, branchId),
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
      });
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Không thể cập nhật trạng thái" }, { status: 500 });
  }
}
