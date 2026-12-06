import type { Prisma } from "@prisma/client";

export interface ExpenseDateRange {
  gte?: Date;
  lte?: Date;
}

/** Khoảng ngày theo giờ Việt Nam (UTC+7), cùng cách tính với báo cáo doanh thu. */
export function expenseDateRange(
  fromDate: string | null,
  toDate: string | null
): ExpenseDateRange {
  const range: ExpenseDateRange = {};
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (fromDate && datePattern.test(fromDate)) {
    const start = new Date(`${fromDate}T00:00:00+07:00`);
    if (!Number.isNaN(start.getTime())) range.gte = start;
  }
  if (toDate && datePattern.test(toDate)) {
    const end = new Date(`${toDate}T23:59:59.999+07:00`);
    if (!Number.isNaN(end.getTime())) range.lte = end;
  }
  return range;
}

/**
 * ADMIN (branchId = undefined) thấy mọi chi nhánh theo chính sách hiện tại;
 * MANAGER/STAFF bị giới hạn đúng chi nhánh được phân công.
 */
export function expenseWhereForBranch(
  branchId: string | undefined,
  range: ExpenseDateRange
): Prisma.ExpenseWhereInput {
  return {
    ...(branchId ? { branchId } : {}),
    ...(Object.keys(range).length > 0 ? { incurredAt: range } : {}),
  };
}
