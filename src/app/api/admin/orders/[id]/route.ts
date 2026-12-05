import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, AuthError } from "@/lib/auth/rbac";
import {
  assertOrderDetailRole,
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { buildOrderLocationSnapshots } from "@/lib/maps/order-locations";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "STAFF"]);
    assertOrderDetailRole(user);
    if (!user.permissions.includes("order:read_branch")) {
      throw new AuthError("Thiếu quyền xem đơn hàng", 403);
    }
    const branchId = getBranchScope(user);
    const { id } = await context.params;

    const order = await prisma.order.findFirst({
      where: orderWhereForBranch(id, branchId),
      include: {
        customer: true,
        items: true,
        statusHistory: {
          include: { changedBy: { select: { fullName: true } } },
          orderBy: { createdAt: "desc" },
        },
        addresses: { orderBy: { addressType: "asc" } },
        deliveryTasks: { select: { taskType: true, address: true } },
      },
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
