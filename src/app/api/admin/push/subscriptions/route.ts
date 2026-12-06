import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";

/** Chỉ trả metadata, KHÔNG trả endpoint hay khóa mã hóa. */
export async function GET() {
  try {
    const user = await requireRole(["ADMIN"]);
    const subscriptions = await prisma.webPushSubscription.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        deviceLabel: true,
        userAgent: true,
        isActive: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ subscriptions });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể tải danh sách thiết bị" }, { status: 500 });
  }
}
