import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requirePermission } from "@/lib/auth/rbac";
import { getBranchScope } from "@/lib/auth/access-policies";

const schema = z.object({ requiresDrying: z.boolean() });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermission("service:manage");
    if (!["ADMIN", "MANAGER"].includes(user.role)) throw new AuthError("Không đủ quyền cấu hình dịch vụ", 403);
    const branchId = getBranchScope(user);
    const { id } = await context.params;
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const existing = await prisma.service.findFirst({ where: { id, ...(branchId ? { branchId } : {}) }, select: { id: true } });
    if (!existing) throw new AuthError("Không tìm thấy dịch vụ trong chi nhánh", 404);
    const service = await prisma.service.update({ where: { id }, data: { requiresDrying: parsed.data.requiresDrying } });
    return NextResponse.json({ service });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Không thể cập nhật dịch vụ" }, { status: 500 });
  }
}
