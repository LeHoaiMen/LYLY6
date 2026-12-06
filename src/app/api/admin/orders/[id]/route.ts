import { NextResponse } from "next/server";
import { PaymentStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requirePermission, AuthError } from "@/lib/auth/rbac";
import {
  activeOrderWhereForBranch,
  assertOrderDetailRole,
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { buildOrderLocationSnapshots } from "@/lib/maps/order-locations";
import { calculateBillableWeight, calculateItemSubtotal } from "@/lib/pricing";
import { editOrderSchema } from "@/lib/validations/order-edit";
import { orderOmit, softDeleteReady } from "@/lib/db/soft-delete-compat";
import { ORDER_SELECT } from "@/lib/db/record-select";
import { apiErrorMessage } from "@/lib/db/error-message";
import {
  canApplyEditedTotal,
  editedDebtAmount,
  editedPaymentStatus,
} from "@/lib/orders/order-edit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("order:read_branch");
    assertOrderDetailRole(user);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { id } = await context.params;

    const order = await prisma.order.findFirst({
      where: orderWhereForBranch(id, branchId),
      include: {
        customer: {
          select: {
            id: true,
            userId: true,
            phone: true,
            fullName: true,
            address: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        items: true,
        statusHistory: {
          include: { changedBy: { select: { fullName: true } } },
          orderBy: { createdAt: "desc" },
        },
        addresses: { orderBy: { addressType: "asc" } },
        deliveryTasks: { select: { taskType: true, address: true } },
      },
      omit: orderOmit(ready),
    });

    if (!order) {
      return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
    }

    const locations = buildOrderLocationSnapshots({
      addresses: order.addresses,
      pickupAddress: order.pickupAddress,
      notes: order.notes,
      deliveryTasks: order.deliveryTasks,
    });
    return NextResponse.json({ order, locations });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải chi tiết đơn hàng" }, { status: 500 });
  }
}

/**
 * Sửa đơn tại quầy/khung admin. Không nhận totalAmount, paidAmount,
 * paymentStatus hay status từ client; mọi thay đổi tiền được tính lại từ
 * snapshot giá đã chốt trên OrderItem (BR-07).
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("order:confirm");
    assertOrderDetailRole(user);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { id } = await context.params;

    const body = await request.json().catch(() => null);
    const parsed = editOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật không hợp lệ" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: ready
          ? activeOrderWhereForBranch(id, branchId)
          : orderWhereForBranch(id, branchId),
        include: {
          customer: {
          select: {
            id: true,
            userId: true,
            phone: true,
            fullName: true,
            address: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
          },
        },
          items: true,
          paymentTransactions: true,
          deliveryTasks: true,
        },
        omit: orderOmit(ready),
      });
      if (!order) throw new AuthError("Không tìm thấy đơn hàng", 404);
      if (["CANCELLED", "COMPLETED"].includes(order.status)) {
        throw new AuthError("Đơn đã hủy hoặc đã hoàn tất không thể chỉnh sửa", 409);
      }
      if (order.deliveryTasks.some((task) => task.status === "COMPLETED")) {
        throw new AuthError("Đơn đã hoàn tất giao nhận không thể chỉnh sửa", 409);
      }

      const netPaid = order.paymentTransactions.reduce(
        (sum, transaction) =>
          sum + (transaction.type === "PAYMENT" ? transaction.amount : -transaction.amount),
        0
      );

      const data: Prisma.OrderUpdateInput = {};
      const oldData: Record<string, unknown> = {};
      const newData: Record<string, unknown> = {};

      if (parsed.data.notes !== undefined) {
        const notes = parsed.data.notes || null;
        oldData.notes = order.notes;
        newData.notes = notes;
        data.notes = notes;
      }

      if (
        parsed.data.customerFullName !== undefined ||
        parsed.data.customerAddress !== undefined
      ) {
        // BR-01: phone là định danh duy nhất. Không cho đổi hồ sơ có tài khoản
        // hoặc có số điện thoại qua màn hình chi tiết đơn.
        if (order.customer.phone || order.customer.userId) {
          throw new AuthError(
            "Không thể sửa hồ sơ khách hàng đã có tài khoản hoặc số điện thoại qua chi tiết đơn",
            409
          );
        }
        const customerData: Prisma.CustomerProfileUpdateInput = {};
        if (parsed.data.customerFullName !== undefined) {
          oldData.customerFullName = order.customer.fullName;
          newData.customerFullName = parsed.data.customerFullName;
          customerData.fullName = parsed.data.customerFullName;
        }
        if (parsed.data.customerAddress !== undefined) {
          const address = parsed.data.customerAddress || null;
          oldData.customerAddress = order.customer.address;
          newData.customerAddress = address;
          customerData.address = address;
        }
        if (Object.keys(customerData).length > 0) {
          await tx.customerProfile.update({
            where: { id: order.customerId },
            data: customerData,
          });
        }
      }

      if (parsed.data.items) {
        const weights = new Map(parsed.data.items.map((item) => [item.id, item.actualWeight]));
        if (
          weights.size !== parsed.data.items.length ||
          order.items.some((item) => !weights.has(item.id))
        ) {
          throw new AuthError("Danh sách dịch vụ không khớp với đơn hàng", 400);
        }

        const priced = order.items.map((item) => {
          const actualWeight = weights.get(item.id)!;
          const billableWeight = calculateBillableWeight(
            actualWeight,
            item.minWeight === null ? null : Number(item.minWeight),
            item.roundingRule
          );
          const subtotal = calculateItemSubtotal(billableWeight, item.unitPrice, item.surcharge);
          return {
            id: item.id,
            actualWeight,
            billableWeight,
            subtotal,
            old: {
              id: item.id,
              actualWeight: item.actualWeight?.toString() ?? null,
              billableWeight: item.billableWeight?.toString() ?? null,
              subtotal: item.subtotal,
            },
          };
        });

        const newSubtotal = priced.reduce((sum, item) => sum + item.subtotal, 0);
        const newTotal = newSubtotal + order.deliveryFee - order.discount;
        if (!canApplyEditedTotal(newTotal, netPaid)) {
          throw new AuthError(
            `Tổng tiền mới (${newTotal}đ) không hợp lệ hoặc thấp hơn số tiền đã thu (${netPaid}đ)`,
            409
          );
        }
        const nextDebt = editedDebtAmount(newTotal, netPaid);

        oldData.items = priced.map((item) => item.old);
        oldData.subtotal = order.subtotal;
        oldData.totalAmount = order.totalAmount;
        oldData.debtAmount = order.debtAmount;
        oldData.paymentStatus = order.paymentStatus;
        newData.items = priced.map(({ id, actualWeight, billableWeight, subtotal }) => ({
          id,
          actualWeight,
          billableWeight,
          subtotal,
        }));
        newData.subtotal = newSubtotal;
        newData.totalAmount = newTotal;
        newData.debtAmount = nextDebt;

        for (const item of priced) {
          await tx.orderItem.update({
            where: { id: item.id },
            data: {
              actualWeight: item.actualWeight,
              billableWeight: item.billableWeight,
              subtotal: item.subtotal,
            },
          });
        }

        data.subtotal = newSubtotal;
        data.totalAmount = newTotal;
        data.debtAmount = nextDebt;
        // Đơn có refund giữ nguyên trạng thái hoàn tiền; các đơn khác được
        // tính lại theo BR-09 mà không tạo/ghi đè giao dịch nào.
        const nextStatus = editedPaymentStatus(
          newTotal,
          netPaid,
          ["REFUNDED", "PARTIALLY_REFUNDED"].includes(order.paymentStatus)
        );
        if (nextStatus) {
          newData.paymentStatus = nextStatus;
          data.paymentStatus = nextStatus as PaymentStatus;
        }
      }

      const result = await tx.order.update({
        where: { id },
        data,
        select: ORDER_SELECT,
      });
      await tx.auditLog.create({
        data: {
          branchId: order.branchId,
          actorId: user.id,
          action: "ORDER_UPDATE",
          entityType: "Order",
          entityId: order.id,
          oldData: oldData as Prisma.InputJsonValue,
          newData: newData as Prisma.InputJsonValue,
        },
      });
      return result;
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[orders/[id]] update failed:", err);
    return NextResponse.json(
      { error: apiErrorMessage(err, "Không thể cập nhật đơn hàng") },
      { status: 500 }
    );
  }
}
