import { NextResponse } from "next/server";
import { authenticateUnified } from "@/lib/auth/credentials";
import { resolvePostLoginRedirect } from "@/lib/auth/login-redirect";
import {
  signSessionToken,
  setSessionCookie,
  SESSION_MAX_AGE_CUSTOMER_REMEMBER,
} from "@/lib/auth/session";
import { logAuthRouteFailure } from "@/lib/auth/route-logging";
import { unifiedLoginSchema } from "@/lib/validations/auth";

const INVALID_CREDENTIALS = "Thông tin đăng nhập hoặc mật khẩu không đúng";

export async function POST(request: Request) {
  try {
    const parsed = unifiedLoginSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { identifier, password, next, rememberMe } = parsed.data;
    const result = await authenticateUnified(identifier, password);

    if (!result.ok) {
      if (result.reason === "ambiguous") {
        console.warn("[auth:unified-login] ambiguous identifier");
      }
      return NextResponse.json(
        { error: INVALID_CREDENTIALS },
        { status: 401 }
      );
    }

    const user = result.user;

    // Chỉ CUSTOMER mới được chọn ghi nhớ 30 ngày.
    // CUSTOMER không chọn ghi nhớ: cookie session (hết khi đóng trình duyệt).
    // Các vai trò khác: giữ nguyên cookie 7 ngày (mặc định của setSessionCookie).
    let maxAge: number | null | undefined = undefined;
    if (result.role === "CUSTOMER") {
      maxAge = rememberMe ? SESSION_MAX_AGE_CUSTOMER_REMEMBER : null;
    }

    const token = await signSessionToken(
      {
        userId: user.id,
        role: result.role,
        branchId: user.branchId,
      },
      maxAge
    );

    await setSessionCookie(token, maxAge);

    return NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        role: result.role,
        branchId: user.branchId,
      },
      rememberMe: result.role === "CUSTOMER" && rememberMe,
      redirectTo: resolvePostLoginRedirect({
        role: result.role,
        mustChangePassword: user.mustChangePassword,
        next: next ?? null,
      }),
    });
  } catch (error) {
    logAuthRouteFailure("unified-login", error);
    return NextResponse.json(
      { error: "Không thể xử lý đăng nhập lúc này" },
      { status: 500 }
    );
  }
}
