import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { getVapidPublicKey, isPushConfigured } from "@/lib/push/vapid";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    if (!isPushConfigured()) {
      return NextResponse.json(
        { error: "Thông báo đẩy chưa được cấu hình trên máy chủ." },
        { status: 503 }
      );
    }
    return NextResponse.json({ publicKey: getVapidPublicKey() });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể lấy khóa thông báo" }, { status: 500 });
  }
}
