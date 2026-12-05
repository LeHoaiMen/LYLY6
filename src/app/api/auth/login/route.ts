import { NextResponse } from "next/server";
import { authenticateCustomer } from "@/lib/auth/credentials";
import { loginSchema } from "@/lib/validations/auth";
import {
  signSessionToken,
  setSessionCookie,
  SESSION_MAX_AGE_CUSTOMER_REMEMBER,
} from "@/lib/auth/session";
import { logAuthRouteFailure } from "@/lib/auth/route-logging";

const INVALID_CREDENTIALS = "Thông tin đăng nhập hoặc mật khẩu không đúng";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { phone, password, rememberMe } = parsed.data;
    const result = await authenticateCustomer(phone, password);

    if (!result.ok) {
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
        phone: user.phone,
        fullName: user.fullName,
        role: result.role,
        branchId: user.branchId,
      },
      rememberMe: result.role === "CUSTOMER" && rememberMe,
    });
  } catch (error) {
    logAuthRouteFailure("customer-login", error);
    return NextResponse.json(
      { error: "Không thể xử lý đăng nhập lúc này" },
      { status: 500 }
    );
  }
}
