import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import argon2 from "argon2";
import { resolveBootstrapAdminPassword } from "./bootstrap-admin-password";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Use process environment variables when no local env file is present.
}

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("Thiếu DIRECT_URL hoặc DATABASE_URL");
}

const bootstrapPassword = resolveBootstrapAdminPassword({
  password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
  nodeEnv: process.env.NODE_ENV,
  directUrl: process.env.DIRECT_URL,
  databaseUrl: process.env.DATABASE_URL,
});
const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const result = await prisma.$transaction(async (tx) => {
    const adminRole = await tx.role.upsert({
      where: { code: "ADMIN" },
      update: {},
      create: {
        code: "ADMIN",
        name: "Chủ cửa hàng",
        description: "Toàn quyền hệ thống",
      },
    });

    const existingAdmin = await tx.user.findFirst({
      where: { roleId: adminRole.id },
      select: { id: true, isActive: true },
    });

    if (existingAdmin) {
      return { created: false, isActive: existingAdmin.isActive };
    }

    const usernameInUse = await tx.user.findUnique({
      where: { username: "admin" },
      select: { id: true },
    });
    if (usernameInUse) {
      throw new Error('Username "admin" đã được tài khoản khác sử dụng');
    }

    const passwordHash = await argon2.hash(bootstrapPassword, {
      type: argon2.argon2id,
    });

    await tx.user.create({
      data: {
        username: "admin",
        passwordHash,
        fullName: "Quản trị viên Ly Ly 6",
        roleId: adminRole.id,
        isActive: true,
        mustChangePassword: true,
      },
    });

    return { created: true, isActive: true };
  });

  if (result.created) {
    console.log("Bootstrap Admin hoàn tất. Tài khoản phải đổi mật khẩu ở lần đăng nhập đầu.");
  } else if (!result.isActive) {
    console.log("Tài khoản ADMIN đã tồn tại nhưng đang bị khóa; không thay đổi tài khoản.");
  } else {
    console.log("Tài khoản ADMIN đã tồn tại; không thay đổi tài khoản.");
  }
}

main()
  .catch(() => {
    console.error("Không thể bootstrap Admin. Kiểm tra cấu hình database và xung đột username.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
