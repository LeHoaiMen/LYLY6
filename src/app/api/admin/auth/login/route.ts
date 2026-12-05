import { NextResponse } from "next/server";
import argon2 from "argon2";
import { prisma } from "@/lib/db/prisma";
import { adminLoginSchema } from "@/lib/validations/auth";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import { logAuthRouteFailure } from "@/lib/auth/route-logging";

const STAFF_ROLES = new Set(["ADMIN", "MANAGER", "STAFF", "SHIPPER"]);

function getRedirectPath(role: string): string {
  switch (role) {
    case "ADMIN":
    case "MANAGER":
      return "/admin";
    case "STAFF":
      return "/admin/orders";
    case "SHIPPER":
      return "/admin/deliveries";
    default:
      return "/";
  }
}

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

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        fullName: true,
        passwordHash: true,
        branchId: true,
        isActive: true,
        mustChangePassword: true,
        role: { select: { code: true } },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Tên đăng nhập hoặc mật khẩu không đúng" },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Tài khoản đã bị khóa" },
        { status: 403 }
      );
    }

    if (!STAFF_ROLES.has(user.role.code)) {
      return NextResponse.json(
        { error: "Tài khoản khách hàng không được phép đăng nhập quản trị" },
        { status: 403 }
      );
    }

    const isValid = await argon2.verify(user.passwordHash, password);
    if (!isValid) {
      return NextResponse.json(
        { error: "Tên đăng nhập hoặc mật khẩu không đúng" },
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
        username: user.username,
        fullName: user.fullName,
        role: user.role.code,
        branchId: user.branchId,
        mustChangePassword: user.mustChangePassword,
      },
      redirectTo: user.mustChangePassword
        ? "/admin/change-password"
        : getRedirectPath(user.role.code),
    });
  } catch (error) {
    logAuthRouteFailure("admin-login", error);
    return NextResponse.json(
      { error: "Không thể xử lý đăng nhập quản trị lúc này" },
      { status: 500 }
    );
  }
}
