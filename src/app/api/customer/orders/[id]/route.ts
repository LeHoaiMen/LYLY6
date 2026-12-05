import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requireRole } from "@/lib/auth/rbac";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole(["CUSTOMER"]);
    if (!user.customerProfileId) throw new AuthError("Không tìm thấy hồ sơ khách hàng", 403);
    const { id } = await context.params;
    const order = await prisma.order.findFirst({
      where: { id, customerId: user.customerProfileId },
      select: {
        id: true,
        orderCode: true,
        status: true,
        paymentStatus: true,
        deliveryType: true,
        totalAmount: true,
        paidAmount: true,
        debtAmount: true,
        createdAt: true,
        updatedAt: true,
        items: { select: { id: true, serviceName: true, unit: true, estimatedWeight: true, actualWeight: true, subtotal: true } },
        addresses: { select: { addressType: true, fullAddress: true, latitude: true, longitude: true, locationNotes: true } },
        deliveryTasks: { select: { taskType: true, status: true } },
        processing: {
          select: {
            status: true,
            requiresDrying: true,
            updatedAt: true,
            history: {
              where: { isPublic: true },
              select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true },
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    });
    if (!order) throw new AuthError("Không tìm thấy đơn hàng", 404);
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Không thể tải chi tiết đơn hàng" }, { status: 500 });
  }
}
