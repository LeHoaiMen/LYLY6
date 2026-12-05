import { NextResponse } from "next/server";
import argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import {
  createCustomerRegistration,
  CustomerRegistrationConflict,
} from "@/lib/auth/customer-registration";

const registerSchema = z.object({
  phone: z.string().trim().min(9, "Số điện thoại không hợp lệ").max(15),
  fullName: z.string().trim().min(2, "Họ tên phải có ít nhất 2 ký tự"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  address: z.string().trim().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { phone, fullName, password, address } = parsed.data;

    const customerRole = await prisma.role.findUnique({
      where: { code: "CUSTOMER" },
      select: { id: true },
    });

    if (!customerRole) {
      return NextResponse.json(
        { error: "Lỗi cấu hình vai trò hệ thống" },
        { status: 500 }
      );
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const user = await prisma.$transaction(async (tx) => {
      return createCustomerRegistration(
        {
          findUserIdByPhone: async (registrationPhone) =>
            (
              await tx.user.findUnique({
                where: { phone: registrationPhone },
                select: { id: true },
              })
            )?.id ?? null,
          findProfileIdByPhone: async (registrationPhone) =>
            (
              await tx.customerProfile.findUnique({
                where: { phone: registrationPhone },
                select: { id: true },
              })
            )?.id ?? null,
          createUser: (data) =>
            tx.user.create({
              data: { ...data, isActive: true },
              select: { id: true, phone: true, fullName: true },
            }),
          createProfile: async (data) => {
            await tx.customerProfile.create({ data });
          },
        },
        { phone, fullName, passwordHash, roleId: customerRole.id, address }
      );
    });

    // Khách hàng đăng ký không có lựa chọn ghi nhớ, dùng session cookie
    // (hết khi đóng trình duyệt) cho CUSTOMER.
    const token = await signSessionToken(
      {
        userId: user.id,
        role: "CUSTOMER",
        branchId: null,
      },
      null
    );
    await setSessionCookie(token, null);

    return NextResponse.json(
      {
        user: {
          id: user.id,
          phone: user.phone,
          fullName: user.fullName,
          role: "CUSTOMER",
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (
      err instanceof CustomerRegistrationConflict ||
      (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")
    ) {
      return NextResponse.json(
        {
          error:
            "Số điện thoại đã được đăng ký hoặc có hồ sơ tại cửa hàng. Vui lòng liên hệ cửa hàng để xác minh.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Không thể đăng ký tài khoản lúc này" },
      { status: 500 }
    );
  }
}
