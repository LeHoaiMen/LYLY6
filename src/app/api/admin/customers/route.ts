import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, AuthError } from "@/lib/auth/rbac";
import {
  customerProfilesWhereForBranch,
  getBranchScope,
  ordersWhereForBranch,
} from "@/lib/auth/access-policies";
import { customerSchema } from "@/lib/validations/business";

export async function GET(request: Request) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "STAFF"]);
    const branchId = getBranchScope(user);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const branchOrderWhere = ordersWhereForBranch(branchId);

    const customers = await prisma.customerProfile.findMany({
      where: {
        ...customerProfilesWhereForBranch(branchId),
        ...(q
          ? {
            OR: [
              { phone: { contains: q } },
              { phone: { endsWith: q } },
              { fullName: { contains: q, mode: "insensitive" } },
            ],
          }
          : {}),
      },
      include: {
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
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
        _count: { select: { orders: { where: branchOrderWhere } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ customers });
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
