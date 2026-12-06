import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requirePermission, AuthError } from "@/lib/auth/rbac";
import {
  activeOrderWhereForBranch,
  assertPaymentRoleAllowed,
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { orderOmit, softDeleteReady } from "@/lib/db/soft-delete-compat";
import { ORDER_SELECT } from "@/lib/db/record-select";
import { apiErrorMessage } from "@/lib/db/error-message";
import { calculatePaymentState } from "@/lib/payments/calculation";
import { paymentSchema } from "@/lib/validations/business";

function buildDateRange(fromDate?: string | null, toDate?: string | null) {
  if (!fromDate && !toDate) return undefined;
  const range: { gte?: Date; lte?: Date } = {};
  if (fromDate) {
    const start = new Date(`${fromDate}T00:00:00+07:00`);
    if (!Number.isNaN(start.getTime())) range.gte = start;
  }
  if (toDate) {
    const end = new Date(`${toDate}T23:59:59.999+07:00`);
    if (!Number.isNaN(end.getTime())) range.lte = end;
  }
  return Object.keys(range).length > 0 ? range : undefined;
}

export async function GET(request: Request) {
  try {
    const user = await requirePermission("payment:collect");
    assertPaymentRoleAllowed(user);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const method = searchParams.get("method");
    const fromDate = searchParams.get("fromDate");
    const toDate = searchParams.get("toDate");

    const dateRange = buildDateRange(fromDate, toDate);

    const transactions = await prisma.paymentTransaction.findMany({
      where: {
        ...(branchId ? { branchId } : {}),
        ...(method && method !== "ALL" ? { method: method as never } : {}),
        ...(dateRange ? { createdAt: dateRange } : {}),
        ...(q
          ? {
              OR: [
                { order: { orderCode: { contains: q, mode: "insensitive" } } },
                { order: { customer: { fullName: { contains: q, mode: "insensitive" } } } },
                { order: { customerPhoneSuffix: { contains: q } } },
                { order: { customer: { phone: { endsWith: q } } } },
              ],
            }
          : {}),
      },
      include: {
        order: {
          select: {
            id: true,
            orderCode: true,
            ...(ready ? { deletedAt: true } : {}),
            customerPhoneSuffix: true,
            customer: { select: { fullName: true, phone: true } },
          },
        },
        createdBy: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const summary = transactions.reduce(
      (acc, tx) => {
        if (tx.type === "PAYMENT") {
          acc.totalIn += tx.amount;
        } else {
          acc.totalRefund += tx.amount;
        }
        return acc;
      },
      { totalIn: 0, totalRefund: 0 }
    );

    return NextResponse.json({
      transactions,
      summary: {
        totalIn: summary.totalIn,
        totalRefund: summary.totalRefund,
        netCollected: summary.totalIn - summary.totalRefund,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải danh sách thanh toán" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = paymentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { orderId, type, method, amount, parentTransactionId, note } = parsed.data;

    const user =
      type === "REFUND"
        ? await requirePermission("payment:refund")
        : await requirePermission("payment:collect");
    assertPaymentRoleAllowed(user);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: ready
          ? activeOrderWhereForBranch(orderId, branchId)
          : orderWhereForBranch(orderId, branchId),
        include: { paymentTransactions: true },
        omit: orderOmit(ready),
      });

      if (!order) {
        throw new AuthError("Không tìm thấy đơn hàng", 404);
      }

      if (type === "REFUND") {
        if (!parentTransactionId) {
          throw new AuthError("Hoàn tiền bắt buộc phải liên kết giao dịch gốc", 400);
        }
        const parentTx = order.paymentTransactions.find(
          (t) => t.id === parentTransactionId && t.type === "PAYMENT"
        );
        if (!parentTx) {
          throw new AuthError("Không tìm thấy giao dịch thu tiền gốc hợp lệ", 400);
        }
        const refundedForParent = order.paymentTransactions
          .filter((t) => t.type === "REFUND" && t.parentTransactionId === parentTransactionId)
          .reduce((s, t) => s + t.amount, 0);

        if (refundedForParent + amount > parentTx.amount) {
          throw new AuthError("Số tiền hoàn vượt quá số tiền còn lại của giao dịch gốc", 400);
        }
      }

      // Chống ghi nhận trùng khi client bấm nhanh nhiều lần: cùng đơn,
      // cùng số tiền/phương thức trong cửa sổ ngắn và cùng người thu.
      const duplicate = await tx.paymentTransaction.findFirst({
        where: {
          orderId: order.id,
          type,
          method,
          amount,
          createdById: user.id,
          createdAt: { gte: new Date(Date.now() - 5000) },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new AuthError("Giao dịch trùng lặp trong thời gian ngắn; vui lòng thử lại sau.", 409);
      }

      const createdTx = await tx.paymentTransaction.create({
        data: {
          branchId: order.branchId,
          orderId: order.id,
          parentTransactionId: type === "REFUND" ? parentTransactionId : null,
          type,
          method,
          amount,
          note,
          createdById: user.id,
        },
      });

      const allTx = [...order.paymentTransactions, createdTx];
      const {
        netPaidAmount,
        debtAmount,
        paymentStatus,
      } = calculatePaymentState(order.totalAmount, allTx);

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          paidAmount: netPaidAmount,
          debtAmount,
          paymentStatus,
        },
        // Không select deletedAt: cột này có thể chưa tồn tại trên DB.
        select: ORDER_SELECT,
      });

      await tx.auditLog.create({
        data: {
          branchId: order.branchId,
          actorId: user.id,
          action: type === "REFUND" ? "PAYMENT_REFUND" : "PAYMENT_COLLECT",
          entityType: "PaymentTransaction",
          entityId: createdTx.id,
          newData: {
            orderId: order.id,
            orderCode: order.orderCode,
            type,
            method,
            amount,
            paidAmount: netPaidAmount,
            debtAmount,
            paymentStatus,
          },
        },
      });

      return { transaction: createdTx, order: updatedOrder };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[payments] collect/refund failed:", err);
    return NextResponse.json(
      { error: apiErrorMessage(err, "Không thể ghi nhận giao dịch") },
      { status: 500 }
    );
  }
}
