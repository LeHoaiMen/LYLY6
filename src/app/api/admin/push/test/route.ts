import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { sendTestPush } from "@/lib/push/send";

export async function POST() {
  try {
    const user = await requireRole(["ADMIN"]);
    const result = await sendTestPush(user.id);
    if (result.skipped) {
      return NextResponse.json(
        { error: "Thông báo đẩy chưa được cấu hình trên máy chủ." },
        { status: 503 }
      );
    }
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể gửi thông báo thử" }, { status: 500 });
  }
}
