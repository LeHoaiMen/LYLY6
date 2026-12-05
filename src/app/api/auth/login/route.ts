import { NextResponse } from "next/server";
import argon2 from "argon2";
import { prisma } from "@/lib/db/prisma";
import { loginSchema } from "@/lib/validations/auth";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import { logAuthRouteFailure } from "@/lib/auth/route-logging";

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

    const { phone, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { phone },
      select: {
        id: true,
        phone: true,
        fullName: true,
        passwordHash: true,
        branchId: true,
        isActive: true,
        role: { select: { code: true } },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Số điện thoại hoặc mật khẩu không đúng" },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Tài khoản đã bị khóa" },
        { status: 403 }
      );
    }

    if (user.role.code !== "CUSTOMER") {
      return NextResponse.json(
        { error: "Tài khoản quản trị vui lòng đăng nhập tại /admin/login" },
        { status: 403 }
      );
    }

    const isValid = await argon2.verify(user.passwordHash, password);
    if (!isValid) {
      return NextResponse.json(
        { error: "Số điện thoại hoặc mật khẩu không đúng" },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      role: user.role.code,
      branchId: user.branchId,
    });

    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        phone: user.phone,
        fullName: user.fullName,
        role: user.role.code,
        branchId: user.branchId,
      },
    });
  } catch (error) {
    logAuthRouteFailure("customer-login", error);
    return NextResponse.json(
      { error: "Không thể xử lý đăng nhập lúc này" },
      { status: 500 }
    );
  }
}
