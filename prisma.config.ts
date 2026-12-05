import { defineConfig } from "prisma/config";

// Hỗ trợ Prisma CLI đọc .env.local ở môi trường local (bỏ qua nếu không có file trên Vercel/CI)
try {
  process.loadEnvFile(".env.local");
} catch {
  // Không có .env.local thì dùng biến môi trường hệ thống
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "npm run db:seed:business",
  },
  datasource: {
    // Ưu tiên DIRECT_URL cho Prisma Migrate trên Neon; fallback về DATABASE_URL
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
