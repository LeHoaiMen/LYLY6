import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requirePermission, AuthError } from "@/lib/auth/rbac";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("report:view");
    const { searchParams } = new URL(request.url);
    const fromDate = searchParams.get("fromDate");
    const toDate = searchParams.get("toDate");

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (fromDate) {
      const start = new Date(`${fromDate}T00:00:00+07:00`);
      if (!Number.isNaN(start.getTime())) dateFilter.gte = start;
    }
    if (toDate) {
      const end = new Date(`${toDate}T23:59:59.999+07:00`);
      if (!Number.isNaN(end.getTime())) dateFilter.lte = end;
    }

    const hasDate = Object.keys(dateFilter).length > 0;
    const branchFilter = user.branchId ? { branchId: user.branchId } : {};

    const [ordersAgg, debtAgg, paymentsAgg, refundsAgg, expensesAgg] = await Promise.all([
      prisma.order.aggregate({
        where: {
          ...branchFilter,
          status: { not: "CANCELLED" },
          ...(hasDate ? { createdAt: dateFilter } : {}),
        },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      prisma.order.aggregate({
        where: {
          ...branchFilter,
          status: { not: "CANCELLED" },
          ...(hasDate ? { createdAt: dateFilter } : {}),
        },
        _sum: { debtAmount: true },
      }),
      prisma.paymentTransaction.aggregate({
        where: {
          ...branchFilter,
          type: "PAYMENT",
          ...(hasDate ? { createdAt: dateFilter } : {}),
        },
        _sum: { amount: true },
      }),
      prisma.paymentTransaction.aggregate({
        where: {
          ...branchFilter,
          type: "REFUND",
          ...(hasDate ? { createdAt: dateFilter } : {}),
        },
        _sum: { amount: true },
      }),
      prisma.expense.aggregate({
        where: {
          ...branchFilter,
          ...(hasDate ? { incurredAt: dateFilter } : {}),
        },
        _sum: { amount: true },
      }),
    ]);

    const recognizedRevenue = ordersAgg._sum.totalAmount ?? 0;
    const totalCollected = paymentsAgg._sum.amount ?? 0;
    const totalRefund = refundsAgg._sum.amount ?? 0;
    const totalDebt = debtAgg._sum.debtAmount ?? 0;
    const totalExpense = expensesAgg._sum.amount ?? 0;
    const estimatedProfit = recognizedRevenue - totalExpense;

    return NextResponse.json({
      report: {
        orderCount: ordersAgg._count.id,
        recognizedRevenue,
        actualCollected: totalCollected - totalRefund,
        totalCollected,
        totalRefund,
        totalDebt,
        totalExpense,
        estimatedProfit,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải báo cáo doanh thu" }, { status: 500 });
  }
}
