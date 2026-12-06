import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import {
  customerWhereForBranch,
  getBranchScope,
} from "@/lib/auth/access-policies";
import { softDeleteReady } from "@/lib/db/soft-delete-compat";
import { editCustomerSchema } from "@/lib/validations/business";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "STAFF"]);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    const { id } = await context.params;

    const body = await request.json().catch(() => null);
    const parsed = editCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu khách hàng không hợp lệ" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const where = ready
        ? customerWhereForBranch(id, branchId)
        : {
            id,
            ...(branchId ? { orders: { some: { branchId } } } : {}),
          };

      const customer = await tx.customerProfile.findFirst({
        where,
        select: {
          id: true,
          fullName: true,
          phone: true,
          userId: true,
          address: true,
          notes: true,
        },
      });
      if (!customer) throw new AuthError("Không tìm thấy khách hàng", 404);

      const data = parsed.data;
      const updateData: Prisma.CustomerProfileUpdateInput = {};
      const oldData: Record<string, unknown> = {};
      const newData: Record<string, unknown> = {};

      for (const key of ["fullName", "address", "notes"] as const) {
        if (data[key] !== undefined && data[key] !== customer[key]) {
          oldData[key] = customer[key];
          newData[key] = data[key];
          updateData[key] = data[key];
        }
      }

      if (data.phone !== undefined && data.phone !== customer.phone) {
        // Không cho đổi SĐT gắn tài khoản đăng nhập: tránh chiếm quyền CUSTOMER.
        if (customer.userId) {
          throw new AuthError(
            "Không thể đổi số điện thoại của khách hàng đã có tài khoản đăng nhập",
            403
          );
        }
        const duplicate = await tx.customerProfile.findFirst({
          where: { phone: data.phone, id: { not: customer.id } },
          select: { id: true },
        });
        if (duplicate) {
          throw new AuthError("Số điện thoại này đã thuộc về khách hàng khác", 409);
        }
        oldData.phone = customer.phone;
        newData.phone = data.phone;
        updateData.phone = data.phone;
      }

      if (Object.keys(updateData).length === 0) return customer;

      const updated = await tx.customerProfile.update({
        where: { id: customer.id },
        data: updateData,
        select: {
          id: true,
          fullName: true,
          phone: true,
          address: true,
          notes: true,
        },
      });

      await tx.auditLog.create({
        data: {
          branchId: branchId ?? null,
          actorId: user.id,
          action: "CUSTOMER_UPDATE",
          entityType: "CustomerProfile",
          entityId: customer.id,
          oldData: oldData as Prisma.InputJsonValue,
          newData: newData as Prisma.InputJsonValue,
        },
      });

      return updated;
    });

    return NextResponse.json({ customer: result });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể cập nhật khách hàng" }, { status: 500 });
  }
}
