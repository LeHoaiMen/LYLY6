import { NextResponse } from "next/server";
import { authenticateStaff } from "@/lib/auth/credentials";
import { resolvePostLoginRedirect } from "@/lib/auth/login-redirect";
import { adminLoginSchema } from "@/lib/validations/auth";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import { logAuthRouteFailure } from "@/lib/auth/route-logging";

const INVALID_CREDENTIALS = "Thông tin đăng nhập hoặc mật khẩu không đúng";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = adminLoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const result = await authenticateStaff(username, password);

    if (!result.ok) {
      return NextResponse.json(
        { error: INVALID_CREDENTIALS },
        { status: 401 }
      );
    }

    const user = result.user;

    const token = await signSessionToken({
      userId: user.id,
      role: result.role,
      branchId: user.branchId,
    });

    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: result.role,
        branchId: user.branchId,
        mustChangePassword: user.mustChangePassword,
      },
      redirectTo: resolvePostLoginRedirect({
        role: result.role,
        mustChangePassword: user.mustChangePassword,
      }),
    });
  } catch (error) {
    logAuthRouteFailure("admin-login", error);
    return NextResponse.json(
      { error: "Không thể xử lý đăng nhập quản trị lúc này" },
      { status: 500 }
    );
  }
}
