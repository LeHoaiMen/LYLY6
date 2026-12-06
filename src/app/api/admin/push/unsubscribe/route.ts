import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";

const schema = z.object({ endpoint: z.string().url("Endpoint không hợp lệ") });

export async function POST(request: Request) {
  try {
    const user = await requireRole(["ADMIN"]);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Yêu cầu không hợp lệ" },
        { status: 400 }
      );
    }
    const result = await prisma.webPushSubscription.updateMany({
      where: { endpoint: parsed.data.endpoint, userId: user.id },
      data: { isActive: false, lastFailureAt: new Date() },
    });
    return NextResponse.json({ removed: result.count });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể hủy đăng ký thiết bị" }, { status: 500 });
  }
}
