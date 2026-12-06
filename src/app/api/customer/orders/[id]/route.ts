import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { deletedAtFilter, softDeleteReady } from "@/lib/db/soft-delete-compat";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole(["CUSTOMER"]);
    if (!user.customerProfileId) throw new AuthError("Không tìm thấy hồ sơ khách hàng", 403);
    const ready = await softDeleteReady();
    const { id } = await context.params;
    const order = await prisma.order.findFirst({
      where: { id, customerId: user.customerProfileId, ...deletedAtFilter(ready) },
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
        notes: true,
        items: {
          select: {
            id: true,
            serviceName: true,
            unit: true,
            unitPrice: true,
            estimatedWeight: true,
            actualWeight: true,
            subtotal: true,
          },
        },
        statusHistory: {
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            note: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
        addresses: {
          select: {
            addressType: true,
            fullAddress: true,
            latitude: true,
            longitude: true,
            locationNotes: true,
          },
        },
        deliveryTasks: {
          select: {
            taskType: true,
            status: true,
            history: {
              select: {
                id: true,
                fromStatus: true,
                toStatus: true,
                createdAt: true,
              },
              orderBy: { createdAt: "desc" },
            },
          },
        },
        paymentTransactions: {
          select: {
            id: true,
            type: true,
            method: true,
            amount: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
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
