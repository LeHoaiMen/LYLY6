import { NextResponse } from "next/server";
import { z } from "zod";
import { PaymentStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requirePermission } from "@/lib/auth/rbac";
import {
  activeOrderWhereForBranch,
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { softDeleteReady } from "@/lib/db/soft-delete-compat";
import { ORDER_SELECT } from "@/lib/db/record-select";
import { apiErrorMessage } from "@/lib/db/error-message";
import {
  canApplyEditedTotal,
  editedPaymentStatus,
} from "@/lib/orders/order-edit";
import { calculateCompletionPricing } from "@/lib/orders/processing-pricing";
import {
  canUpdateOrderProcessing,
  processingStatusFromLegacyOrder,
  toProcessingDisplayStatus,
} from "@/lib/orders/processing";

const schema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        actualWeight: z.number().finite().positive("Khối lượng phải lớn hơn 0"),
      })
    )
    .min(1, "Đơn phải có ít nhất 1 dịch vụ"),
  note: z.string().trim().max(500).optional(),
  isPublic: z.boolean().default(false),
  confirmed: z.literal(true),
});

/** Hoàn tất giặt sấy + chốt cân nặng và giá cuối cùng trong một transaction. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermission("order:update_status");
    if (!canUpdateOrderProcessing(user.role)) {
      throw new AuthError("Vai trò này không được cập nhật tiến độ giặt/sấy", 403);
    }
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { id } = await context.params;
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu cân nặng không hợp lệ" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: ready
          ? activeOrderWhereForBranch(id, branchId)
          : orderWhereForBranch(id, branchId),
        select: {
          id: true,
          orderCode: true,
          branchId: true,
          status: true,
          subtotal: true,
          deliveryFee: true,
          discount: true,
          totalAmount: true,
          paymentStatus: true,
          paymentTransactions: { select: { type: true, amount: true } },
          processing: true,
          items: {
            select: {
              id: true,
              serviceName: true,
              unit: true,
              unitPrice: true,
              minWeight: true,
              roundingRule: true,
              surcharge: true,
              requiresDrying: true,
              actualWeight: true,
              billableWeight: true,
              subtotal: true,
            },
          },
        },
      });
      if (!order) throw new AuthError("Không tìm thấy đơn hàng", 404);
      if (["CANCELLED", "COMPLETED"].includes(order.status)) {
        throw new AuthError("Đơn đã hủy hoặc hoàn tất không thể chốt giá", 409);
      }

      const requiresDrying =
        order.processing?.requiresDrying ?? order.items.some((item) => item.requiresDrying);
      const currentDisplay = toProcessingDisplayStatus(
        order.processing?.status ?? processingStatusFromLegacyOrder(order.status, requiresDrying)
      );
      if (currentDisplay === "COMPLETED") {
        throw new AuthError("Đơn đã hoàn tất xử lý giặt sấy", 409);
      }

      const weights = new Map(parsed.data.items.map((item) => [item.id, item.actualWeight]));
      if (
        weights.size !== parsed.data.items.length ||
        order.items.some((item) => !weights.has(item.id))
      ) {
        throw new AuthError("Danh sách dịch vụ cân nặng không khớp với đơn hàng", 400);
      }

      const netPaid = order.paymentTransactions.reduce(
        (sum, txn) => sum + (txn.type === "PAYMENT" ? txn.amount : -txn.amount),
        0
      );
      const pricingItems = order.items.map((item) => ({
        id: item.id,
        serviceName: item.serviceName,
        unit: item.unit,
        unitPrice: item.unitPrice,
        minWeight: item.minWeight === null ? null : Number(item.minWeight),
        roundingRule: item.roundingRule,
        surcharge: item.surcharge,
      }));
      const pricing = calculateCompletionPricing(
        pricingItems,
        Object.fromEntries(weights),
        order.deliveryFee,
        order.discount,
        netPaid
      );
      if (!canApplyEditedTotal(pricing.total, netPaid)) {
        throw new AuthError(
          `Tổng tiền mới (${pricing.total}đ) không hợp lệ hoặc thấp hơn số tiền đã thu (${netPaid}đ)`,
          409
        );
      }

      for (const item of pricing.priced) {
        await tx.orderItem.update({
          where: { id: item.id },
          data: {
            actualWeight: item.actualWeight,
            billableWeight: item.billableWeight,
            subtotal: item.subtotal,
          },
        });
      }

      const previousStatus = order.processing?.status ?? null;
      const processing = order.processing
        ? await tx.orderProcessing.update({
            where: { orderId: id },
            data: { status: "COMPLETED", requiresDrying, updatedById: user.id },
          })
        : await tx.orderProcessing.create({
            data: { orderId: id, status: "COMPLETED", requiresDrying, updatedById: user.id },
          });

      const history = await tx.orderProcessingHistory.create({
        data: {
          processingId: processing.id,
          fromStatus: previousStatus,
          toStatus: "COMPLETED",
          changedById: user.id,
          note: parsed.data.note || null,
          isPublic: parsed.data.isPublic,
        },
        include: { changedBy: { select: { fullName: true } } },
      });

      const hasRefund = order.paymentTransactions.some((txn) => txn.type === "REFUND");
      const nextPaymentStatus = editedPaymentStatus(pricing.total, netPaid, hasRefund);
      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          subtotal: pricing.subtotal,
          totalAmount: pricing.total,
          debtAmount: pricing.debt,
          ...(nextPaymentStatus ? { paymentStatus: nextPaymentStatus as PaymentStatus } : {}),
        },
        select: ORDER_SELECT,
      });

      await tx.auditLog.create({
        data: {
          branchId: order.branchId,
          actorId: user.id,
          action: "PROCESSING_COMPLETE_PRICED",
          entityType: "Order",
          entityId: order.id,
          oldData: {
            subtotal: order.subtotal,
            totalAmount: order.totalAmount,
            processingStatus: previousStatus,
            items: order.items.map((item) => ({
              id: item.id,
              actualWeight: item.actualWeight?.toString() ?? null,
              billableWeight: item.billableWeight?.toString() ?? null,
              subtotal: item.subtotal,
            })),
          } as Prisma.InputJsonValue,
          newData: {
            subtotal: pricing.subtotal,
            totalAmount: pricing.total,
            debtAmount: pricing.debt,
            paidAmount: netPaid,
            processingStatus: "COMPLETED",
            note: parsed.data.note || null,
            items: pricing.priced.map((item) => ({ ...item })),
          } as unknown as Prisma.InputJsonValue,
        },
      });

      return { order: updatedOrder, processing, history, pricing };
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[processing/complete-price] failed:", error);
    return NextResponse.json(
      { error: apiErrorMessage(error, "Không thể hoàn tất xử lý và cập nhật giá") },
      { status: 500 }
    );
  }
}
