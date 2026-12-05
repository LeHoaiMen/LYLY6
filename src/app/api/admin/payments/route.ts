import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requirePermission, AuthError } from "@/lib/auth/rbac";
import {
  assertPaymentRoleAllowed,
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { paymentSchema } from "@/lib/validations/business";
import { PaymentStatus } from "@prisma/client";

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

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: orderWhereForBranch(orderId, branchId),
        include: { paymentTransactions: true },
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
      const totalPayment = allTx
        .filter((t) => t.type === "PAYMENT")
        .reduce((s, t) => s + t.amount, 0);
      const totalRefund = allTx
        .filter((t) => t.type === "REFUND")
        .reduce((s, t) => s + t.amount, 0);

      const netPaidAmount = totalPayment - totalRefund;
      const debtAmount = Math.max(0, order.totalAmount - netPaidAmount);

      let paymentStatus: PaymentStatus = "UNPAID";
      if (totalRefund > 0) {
        paymentStatus = netPaidAmount <= 0 ? "REFUNDED" : "PARTIALLY_REFUNDED";
      } else if (netPaidAmount >= order.totalAmount && order.totalAmount > 0) {
        paymentStatus = "PAID";
      } else if (netPaidAmount > 0) {
        paymentStatus = "PARTIAL";
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          paidAmount: netPaidAmount,
          debtAmount,
          paymentStatus,
        },
      });

      return { transaction: createdTx, order: updatedOrder };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Không thể ghi nhận giao dịch" }, { status: 500 });
  }
}
