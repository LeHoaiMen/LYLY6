import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, AuthError } from "@/lib/auth/rbac";

export async function GET() {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "STAFF"]);
    const services = await prisma.service.findMany({
      where: {
        isActive: true,
        ...(user.branchId ? { branchId: user.branchId } : {}),
      },
      orderBy: { price: "asc" },
    });

    return NextResponse.json({ services });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải danh sách dịch vụ" }, { status: 500 });
  }
}
