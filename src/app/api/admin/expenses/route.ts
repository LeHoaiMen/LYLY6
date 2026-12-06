import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requirePermission } from "@/lib/auth/rbac";
import { getBranchScope } from "@/lib/auth/access-policies";
import { expenseSchema } from "@/lib/validations/business";
import { expenseDateRange, expenseWhereForBranch } from "@/lib/expenses/expense-query";

// Dùng permission expense:create làm mức tối thiểu chung của ADMIN/MANAGER/STAFF.
// SHIPPER và CUSTOMER không có permission này nên bị chặn ở backend.
export async function GET(request: Request) {
  try {
    const user = await requirePermission("expense:create");
    const branchId = getBranchScope(user);
    const { searchParams } = new URL(request.url);
    const range = expenseDateRange(
      searchParams.get("fromDate"),
      searchParams.get("toDate")
    );
    const where = expenseWhereForBranch(branchId, range);

    const [expenses, aggregate] = await Promise.all([
      prisma.expense.findMany({
        where,
        orderBy: [{ incurredAt: "desc" }, { createdAt: "desc" }],
        include: { createdBy: { select: { fullName: true } } },
      }),
      prisma.expense.aggregate({ where, _sum: { amount: true }, _count: { id: true } }),
    ]);

    return NextResponse.json({
      expenses: expenses.map((expense) => ({
        id: expense.id,
        amount: expense.amount,
        description: expense.description,
        category: expense.category,
        method: expense.method,
        incurredAt: expense.incurredAt.toISOString(),
        createdAt: expense.createdAt.toISOString(),
        createdBy: expense.createdBy,
      })),
      total: aggregate._sum.amount ?? 0,
      count: aggregate._count.id,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể tải danh sách chi phí" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("expense:create");
    // ADMIN không bị ràng buộc chi nhánh khi đọc, nhưng khi ghi thì dùng
    // chi nhánh mặc định theo đúng quy ước hiện tại của API tạo đơn.
    let branchId = getBranchScope(user);
    if (!branchId) {
      branchId = (
        await prisma.branch.findUnique({
          where: { code: "LL6-CT01" },
          select: { id: true },
        })
      )?.id;
    }
    if (!branchId) {
      return NextResponse.json({ error: "Không tìm thấy chi nhánh" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu chi phí không hợp lệ" },
        { status: 400 }
      );
    }

    // Dùng các trường có sẵn của model Expense: category OTHER, method CASH,
    // description = ghi chú, incurredAt = thời điểm ghi nhận. Không đụng
    // CashShift hay PaymentTransaction.
    const expense = await prisma.$transaction(async (tx) => {
      const created = await tx.expense.create({
        data: {
          branchId,
          createdById: user.id,
          amount: parsed.data.amount,
          category: "OTHER",
          method: "CASH",
          description: parsed.data.note,
          incurredAt: new Date(),
        },
        include: { createdBy: { select: { fullName: true } } },
      });

      await tx.auditLog.create({
        data: {
          branchId: created.branchId,
          actorId: user.id,
          action: "EXPENSE_CREATE",
          entityType: "Expense",
          entityId: created.id,
          newData: {
            amount: created.amount,
            category: created.category,
            method: created.method,
            description: created.description,
            incurredAt: created.incurredAt.toISOString(),
            branchId: created.branchId,
            createdById: created.createdById,
          },
        },
      });

      return created;
    });

    return NextResponse.json({ expense: {
      id: expense.id,
      amount: expense.amount,
      description: expense.description,
      category: expense.category,
      method: expense.method,
      incurredAt: expense.incurredAt.toISOString(),
      createdAt: expense.createdAt.toISOString(),
      createdBy: expense.createdBy,
    } }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể lưu chi phí" }, { status: 500 });
  }
}
