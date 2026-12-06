import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, AuthError } from "@/lib/auth/rbac";
import {
  customerProfilesWhereForBranch,
  getBranchScope,
} from "@/lib/auth/access-policies";
import { customerSchema } from "@/lib/validations/business";
import {
  customerOmit,
  deletedAtFilter,
  softDeleteReady,
} from "@/lib/db/soft-delete-compat";

function getCustomerSourceLabel(
  onlineCount: number,
  walkInCount: number
): { key: string; label: string } {
  if (onlineCount > 0 && walkInCount > 0) {
    return { key: "both", label: "Khách cả hai nguồn" };
  }
  if (onlineCount > 0) {
    return { key: "online", label: "Khách đặt online" };
  }
  if (walkInCount > 0) {
    return { key: "walk_in", label: "Khách đến quầy" };
  }
  return { key: "none", label: "Chưa có đơn hàng" };
}

export async function GET(request: Request) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "STAFF"]);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const sourceFilter = searchParams.get("source")?.trim();
    const archived = searchParams.get("archived") === "1";
    if (archived && !ready) {
      return NextResponse.json(
        { error: "Tính năng lưu trữ chưa sẵn sàng; cần áp dụng migration deletedAt" },
        { status: 503 }
      );
    }
    const branchOrderWhere = ready
      ? {
          ...(branchId ? { branchId } : {}),
          ...deletedAtFilter(ready, archived),
        }
      : branchId
        ? { branchId }
        : {};

    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("pageSize") ?? "20", 10))
    );
    const skip = (page - 1) * pageSize;

    // Tính phân bố loại đơn theo khách hàng để xác định nguồn khách
    const orderTypeStats = await prisma.order.groupBy({
      by: ["customerId", "orderType"],
      where: branchOrderWhere,
      _count: { id: true },
    });

    const sourceMap = new Map<
      string,
      {
        online: number;
        walkIn: number;
        totalOrderValue: number;
        lastOrderAt: Date | null;
      }
    >();
    for (const stat of orderTypeStats) {
      if (!sourceMap.has(stat.customerId)) {
        sourceMap.set(stat.customerId, {
          online: 0,
          walkIn: 0,
          totalOrderValue: 0,
          lastOrderAt: null,
        });
      }
      const entry = sourceMap.get(stat.customerId)!;
      if (stat.orderType === "ONLINE") entry.online = stat._count.id;
      if (stat.orderType === "WALK_IN") entry.walkIn = stat._count.id;
    }

    // Lấy tổng giá trị đơn hàng và đơn gần nhất cho mỗi khách.
    // Lưu ý: totalAmount là giá trị đơn hàng, không phải tiền đã thanh toán thực tế.
    // Tiền thực thu cần tính từ PaymentTransaction (SUM(PAYMENT) - SUM(REFUND)).
    const orderAggregations = await prisma.order.groupBy({
      by: ["customerId"],
      where: branchOrderWhere,
      _sum: { totalAmount: true },
      _max: { createdAt: true },
    });
    for (const agg of orderAggregations) {
      const entry = sourceMap.get(agg.customerId);
      if (entry) {
        entry.totalOrderValue = agg._sum.totalAmount ?? 0;
        entry.lastOrderAt = agg._max.createdAt ?? null;
      }
    }

    function getSourceKey(customerId: string): string {
      const stats = sourceMap.get(customerId);
      if (!stats) return "none";
      if (stats.online > 0 && stats.walkIn > 0) return "both";
      if (stats.online > 0) return "online";
      if (stats.walkIn > 0) return "walk_in";
      return "none";
    }

    // Lọc theo nguồn nếu có yêu cầu
    let customerIdsBySource: string[] | undefined;
    if (sourceFilter) {
      customerIdsBySource = Array.from(sourceMap.entries())
        .filter(([, stats]) => {
          if (sourceFilter === "online")
            return stats.online > 0 && stats.walkIn === 0;
          if (sourceFilter === "walk_in")
            return stats.walkIn > 0 && stats.online === 0;
          if (sourceFilter === "both")
            return stats.online > 0 && stats.walkIn > 0;
          return true;
        })
        .map(([id]) => id);
    }

    const where: Record<string, unknown> = !ready
      ? branchId
        ? { orders: { some: { branchId } } }
        : {}
      : archived
        ? {
            ...(branchId ? { orders: { some: { branchId } } } : {}),
            deletedAt: { not: null },
          }
        : {
            ...customerProfilesWhereForBranch(branchId),
          };

    if (q) {
      (where as Record<string, unknown>).OR = [
        { phone: { contains: q } },
        { phone: { endsWith: q } },
        { fullName: { contains: q, mode: "insensitive" } },
      ];
    }

    if (customerIdsBySource) {
      (where as Record<string, unknown>).id = { in: customerIdsBySource };
    }

    const [customers, total] = await prisma.$transaction([
      prisma.customerProfile.findMany({
        where,
        include: {
          user: {
            select: { id: true, isActive: true, role: { select: { code: true } } },
          },
          orders: {
            where: branchOrderWhere,
            select: {
              id: true,
              orderCode: true,
              totalAmount: true,
              status: true,
              paymentStatus: true,
              createdAt: true,
              customerPhoneSuffix: true,
              orderType: true,
            },
            orderBy: { createdAt: "desc" },
            take: 5,
          },
          _count: { select: { orders: { where: branchOrderWhere } } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
        omit: customerOmit(ready),
      }),
      prisma.customerProfile.count({ where }),
    ]);

    const customersWithSource = customers.map((c) => {
      const stats = sourceMap.get(c.id);
      const sourceKey = getSourceKey(c.id);
      const { label } = getCustomerSourceLabel(
        stats?.online ?? 0,
        stats?.walkIn ?? 0
      );
      const totalOrderValue = stats?.totalOrderValue ?? 0;
      const lastOrderAt =
        stats?.lastOrderAt ?? c.orders[0]?.createdAt ?? c.createdAt;

      return {
        id: c.id,
        phone: c.phone,
        fullName: c.fullName,
        address: c.address,
        notes: c.notes,
        source: sourceKey,
        sourceLabel: label,
        totalOrders: c._count.orders,
        totalOrderValue,
        lastOrderAt,
        hasAccount: !!c.user,
        accountActive: c.user?.isActive ?? false,
        accountRole: c.user?.role.code ?? null,
        createdAt: c.createdAt,
        deletedAt: c.deletedAt,
        orders: c.orders,
      };
    });

    return NextResponse.json({
      customers: customersWithSource,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải danh sách khách hàng" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "STAFF"]);
    getBranchScope(user);
    const body = await request.json();
    const parsed = customerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const existing = await prisma.customerProfile.findUnique({
      where: { phone: parsed.data.phone },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Số điện thoại khách hàng này đã tồn tại" },
        { status: 409 }
      );
    }

    const customer = await prisma.customerProfile.create({
      data: parsed.data,
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Không thể tạo khách hàng" }, { status: 500 });
  }
}
