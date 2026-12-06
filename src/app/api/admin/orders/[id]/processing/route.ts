import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requirePermission } from "@/lib/auth/rbac";
import {
  activeOrderWhereForBranch,
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { softDeleteReady } from "@/lib/db/soft-delete-compat";
import {
  PROCESSING_DISPLAY_STAGES,
  canUpdateOrderProcessing,
  toProcessingDisplayStatus,
  toStoredProcessingStatus,
} from "@/lib/orders/processing";

// API chỉ nhận 3 trạng thái hiển thị. Mọi giá trị lưu vào DB được ánh xạ
// qua helper dùng chung, không để frontend tự gửi enum nội bộ cũ.
const schema = z.object({
  status: z.enum(["PENDING", "WASHING", "COMPLETED"]),
  note: z.string().trim().max(500).optional(),
  isPublic: z.boolean().default(false),
  confirmed: z.literal(true),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermission("order:update_status");
    if (!canUpdateOrderProcessing(user.role)) {
      throw new AuthError("Vai trò này không được cập nhật tiến độ giặt/sấy", 403);
    }
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { id } = await context.params;
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" }, { status: 400 });
    }

    const nextDisplay = parsed.data.status;

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: ready
          ? activeOrderWhereForBranch(id, branchId)
          : orderWhereForBranch(id, branchId),
        select: { id: true, items: { select: { requiresDrying: true } }, processing: true },
      });
      if (!order) throw new AuthError("Không tìm thấy đơn hàng", 404);

      const currentDisplay = toProcessingDisplayStatus(order.processing?.status ?? null);
      if (PROCESSING_DISPLAY_STAGES.indexOf(nextDisplay) < PROCESSING_DISPLAY_STAGES.indexOf(currentDisplay)) {
        throw new AuthError("Không thể quay lại tiến độ đã xử lý", 400);
      }

      const requiresDrying = order.processing?.requiresDrying ?? order.items.some((item) => item.requiresDrying);
      const nextStored = toStoredProcessingStatus(nextDisplay);
      const previousStatus = order.processing?.status ?? null;
      const processing = order.processing
        ? await tx.orderProcessing.update({
            where: { orderId: id },
            data: { status: nextStored, requiresDrying, updatedById: user.id },
          })
        : await tx.orderProcessing.create({
            data: { orderId: id, status: nextStored, requiresDrying, updatedById: user.id },
          });
      const history = await tx.orderProcessingHistory.create({
        data: {
          processingId: processing.id,
          fromStatus: previousStatus,
          toStatus: nextStored,
          changedById: user.id,
          note: parsed.data.note || null,
          isPublic: parsed.data.isPublic,
        },
        include: { changedBy: { select: { fullName: true } } },
      });
      return { processing, history };
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Không thể cập nhật tiến độ xử lý" }, { status: 500 });
  }
}
