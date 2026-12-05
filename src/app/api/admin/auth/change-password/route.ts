import { NextResponse } from "next/server";
import argon2 from "argon2";
import { z } from "zod";
import { AuthError, requireAuth } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";

const STAFF_ROLES = new Set(["ADMIN", "MANAGER", "STAFF", "SHIPPER"]);

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
  newPassword: z
    .string()
    .min(12, "Mật khẩu mới phải có ít nhất 12 ký tự")
    .max(128, "Mật khẩu mới không được vượt quá 128 ký tự"),
});

export async function POST(request: Request) {
  try {
    const user = await requireAuth({ allowMustChangePassword: true });

    if (!STAFF_ROLES.has(user.role)) {
      return NextResponse.json({ error: "Không có quyền đổi mật khẩu quản trị" }, { status: 403 });
    }

    if (!user.mustChangePassword) {
      return NextResponse.json(
        { error: "Tài khoản không yêu cầu đổi mật khẩu bắt buộc" },
        { status: 409 }
      );
    }

    const parsed = changePasswordSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true, isActive: true },
    });

    if (!account || !account.isActive) {
      return NextResponse.json({ error: "Tài khoản không còn hoạt động" }, { status: 401 });
    }

    if (!(await argon2.verify(account.passwordHash, parsed.data.currentPassword))) {
      return NextResponse.json({ error: "Mật khẩu hiện tại không đúng" }, { status: 401 });
    }

    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return NextResponse.json(
        { error: "Mật khẩu mới phải khác mật khẩu hiện tại" },
        { status: 400 }
      );
    }

    const passwordHash = await argon2.hash(parsed.data.newPassword, {
      type: argon2.argon2id,
    });
    const updated = await prisma.user.updateMany({
      where: { id: user.id, mustChangePassword: true, isActive: true },
      data: { passwordHash, mustChangePassword: false },
    });

    if (updated.count !== 1) {
      return NextResponse.json(
        { error: "Trạng thái tài khoản đã thay đổi. Vui lòng đăng nhập lại." },
        { status: 409 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Không thể đổi mật khẩu lúc này" },
      { status: 500 }
    );
  }
}
