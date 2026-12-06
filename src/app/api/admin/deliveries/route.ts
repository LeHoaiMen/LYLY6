import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, AuthError } from "@/lib/auth/rbac";
import {
  deliveryTasksWhereForActor,
  getBranchScope,
} from "@/lib/auth/access-policies";
import { z } from "zod";
import { softDeleteReady } from "@/lib/db/soft-delete-compat";
import { ORDER_SELECT } from "@/lib/db/record-select";
import { apiErrorMessage } from "@/lib/db/error-message";

const updateDeliverySchema = z.object({
  taskId: z.string().min(1),
  status: z.enum(["PENDING", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "FAILED"]),
  shipperId: z.string().optional(),
  note: z.string().trim().optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "SHIPPER"]);
    const ready = await softDeleteReady();
    const archived = new URL(request.url).searchParams.get("archived") === "1";
    if (archived && !ready) {
      return NextResponse.json(
        { error: "Tính năng lưu trữ chưa sẵn sàng; cần áp dụng migration deletedAt" },
        { status: 503 }
      );
    }
    const tasks = await prisma.deliveryTask.findMany({
      // DB chưa có cột deletedAt thì không thể lọc theo trạng thái lưu trữ.
      where: deliveryTasksWhereForActor(user, archived || !ready),
      include: {
        order: {
          select: {
            id: true,
            orderCode: true,
            status: true,
            customerPhoneSuffix: true,
            customer: { select: { fullName: true, phone: true } },
            addresses: {
              select: {
                addressType: true,
                fullAddress: true,
                latitude: true,
                longitude: true,
                locationNotes: true,
              },
            },
          },
        },
        shipper: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const tasksWithAssignedLocation = tasks.map((task) => {
      const snapshot = task.order.addresses.find(
        (address) => address.addressType === task.taskType
      );
      const { addresses: _addresses, ...order } = task.order;
      void _addresses;
      return {
        ...task,
        order,
        location: snapshot
          ? {
              fullAddress: snapshot.fullAddress,
              latitude: snapshot.latitude,
              longitude: snapshot.longitude,
              locationNotes: snapshot.locationNotes,
            }
          : {
              fullAddress: task.address,
              latitude: null,
              longitude: null,
              locationNotes: null,
            },
        canViewOrderDetails: user.role !== "SHIPPER",
      };
    });

    return NextResponse.json({ tasks: tasksWithAssignedLocation });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải danh sách giao nhận" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "SHIPPER"]);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const body = await request.json();
    const parsed = updateDeliverySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { taskId, status, shipperId, note } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.deliveryTask.findFirst({
        where: {
          id: taskId,
          ...(user.role === "SHIPPER" ? { shipperId: user.id } : {}),
          ...(branchId ? { order: { branchId } } : {}),
        },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              branchId: true,
              ...(ready ? { deletedAt: true } : {}),
            },
          },
        },
      });

      if (!existing) {
        throw new AuthError("Không tìm thấy nhiệm vụ giao nhận", 404);
      }
      if (existing.order.deletedAt) {
        throw new AuthError("Đơn hàng đã được lưu trữ, không thể thao tác giao nhận", 409);
      }
      if (user.role === "SHIPPER" && shipperId) {
        throw new AuthError("Nhân viên giao nhận không thể tự phân công nhiệm vụ", 403);
      }
      if (shipperId) {
        const assignedShipper = await tx.user.findFirst({
          where: {
            id: shipperId,
            isActive: true,
            branchId: existing.order.branchId,
            role: { code: "SHIPPER" },
          },
          select: { id: true },
        });
        if (!assignedShipper) {
          throw new AuthError("Chỉ được phân công nhân viên giao nhận đang hoạt động cùng chi nhánh", 400);
        }
      }

      const task = await tx.deliveryTask.update({
        where: { id: taskId },
        data: {
          status,
          ...(shipperId ? { shipperId, assignedById: user.id } : {}),
          ...(status === "COMPLETED" ? { completedAt: new Date() } : {}),
          ...(status === "FAILED"
            ? { attemptCount: { increment: 1 }, failureReason: note }
            : {}),
          history: {
            create: {
              fromStatus: existing.status,
              toStatus: status,
              changedById: user.id,
              note,
            },
          },
        },
      });

      // Nếu giao hàng hoàn tất, cập nhật Order sang COMPLETED (không đụng thanh toán)
      if (status === "COMPLETED" && existing.taskType === "DELIVERY") {
        await tx.order.update({
          where: { id: existing.order.id },
          data: {
            status: "COMPLETED",
            statusHistory: {
              create: {
                fromStatus: existing.order.status,
                toStatus: "COMPLETED",
                changedById: user.id,
                note: note ?? "Giao hàng tận nhà thành công",
              },
            },
          },
          select: ORDER_SELECT,
        });
      }

      return task;
    });

    return NextResponse.json({ task: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[deliveries] update failed:", err);
    return NextResponse.json(
      { error: apiErrorMessage(err, "Không thể cập nhật giao nhận") },
      { status: 500 }
    );
  }
}
