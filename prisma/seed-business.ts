import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Dùng biến môi trường hệ thống nếu không có .env.local
}

const pool = new Pool({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const ROLES = [
  { code: "ADMIN", name: "Chủ cửa hàng", description: "Toàn quyền hệ thống" },
  { code: "MANAGER", name: "Quản lý cửa hàng", description: "Quản lý vận hành chi nhánh" },
  { code: "STAFF", name: "Nhân viên", description: "Nhân viên quầy và giặt sấy" },
  { code: "SHIPPER", name: "Nhân viên giao nhận", description: "Lấy và giao đồ tận nơi" },
  { code: "CUSTOMER", name: "Khách hàng", description: "Khách hàng đặt lịch trực tuyến" },
] as const;

const PERMISSIONS = [
  { code: "order:read_own", description: "Xem đơn hàng của chính mình" },
  { code: "order:create_online", description: "Đặt đơn trực tuyến" },
  { code: "order:read_branch", description: "Xem tất cả đơn hàng chi nhánh" },
  { code: "order:create_walkin", description: "Tạo đơn tại quầy" },
  { code: "order:confirm", description: "Xác nhận đơn online & chốt giá" },
  { code: "order:update_status", description: "Cập nhật trạng thái giặt sấy" },
  { code: "payment:collect", description: "Ghi nhận thu tiền đơn hàng" },
  { code: "payment:refund", description: "Thực hiện hoàn tiền" },
  { code: "service:manage", description: "Quản lý dịch vụ và bảng giá" },
  { code: "expense:create", description: "Tạo khoản chi phí" },
  { code: "expense:manage", description: "Quản lý danh mục chi phí" },
  { code: "shift:manage", description: "Mở và chốt ca làm việc" },
  { code: "delivery:read_assigned", description: "Xem nhiệm vụ giao nhận được phân công" },
  { code: "delivery:update", description: "Cập nhật trạng thái giao nhận" },
  { code: "report:view", description: "Xem báo cáo doanh thu và lợi nhuận" },
  { code: "user:manage", description: "Quản lý nhân viên và phân quyền" },
  { code: "branch:manage", description: "Cấu hình chi nhánh" },
] as const;

const ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: [
    "order:read_branch",
    "order:create_walkin",
    "order:confirm",
    "order:update_status",
    "payment:collect",
    "payment:refund",
    "service:manage",
    "expense:create",
    "expense:manage",
    "shift:manage",
    "delivery:update",
    "report:view",
    "user:manage",
    "branch:manage",
  ],
  MANAGER: [
    "order:read_branch",
    "order:create_walkin",
    "order:confirm",
    "order:update_status",
    "payment:collect",
    "payment:refund",
    "service:manage",
    "expense:create",
    "expense:manage",
    "shift:manage",
    "delivery:update",
    "report:view",
  ],
  STAFF: [
    "order:read_branch",
    "order:create_walkin",
    "order:confirm",
    "order:update_status",
    "payment:collect",
    "expense:create",
    "shift:manage",
  ],
  SHIPPER: [
    "delivery:read_assigned",
    "delivery:update",
  ],
  CUSTOMER: [
    "order:read_own",
    "order:create_online",
  ],
};

async function main() {
  await prisma.$transaction(async (tx) => {
    // 1. Chi nhánh mặc định LL6-CT01
    const branch = await tx.branch.upsert({
      where: { code: "LL6-CT01" },
      update: {
        name: "Ly Ly 6 - Hậu Thạnh Mỹ",
        address: "Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ, Việt Nam",
        isActive: true,
      },
      create: {
        code: "LL6-CT01",
        name: "Ly Ly 6 - Hậu Thạnh Mỹ",
        address: "Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ, Việt Nam",
        isActive: true,
      },
    });

    // 2. Roles
    const roleMap = new Map<string, string>();
    for (const r of ROLES) {
      const role = await tx.role.upsert({
        where: { code: r.code },
        update: { name: r.name, description: r.description },
        create: { code: r.code, name: r.name, description: r.description },
      });
      roleMap.set(r.code, role.id);
    }

    // 3. Permissions
    const permMap = new Map<string, string>();
    for (const p of PERMISSIONS) {
      const perm = await tx.permission.upsert({
        where: { code: p.code },
        update: { description: p.description },
        create: { code: p.code, description: p.description },
      });
      permMap.set(p.code, perm.id);
    }

    // 4. RolePermissions (dùng createMany + skipDuplicates để tối ưu round-trip)
    const rolePermRows: { roleId: string; permissionId: string }[] = [];
    for (const [roleCode, permCodes] of Object.entries(ROLE_PERMISSIONS)) {
      const roleId = roleMap.get(roleCode);
      if (!roleId) continue;

      for (const permCode of permCodes) {
        const permissionId = permMap.get(permCode);
        if (!permissionId) continue;
        rolePermRows.push({ roleId, permissionId });
      }
    }

    if (rolePermRows.length > 0) {
      await tx.rolePermission.createMany({
        data: rolePermRows,
        skipDuplicates: true,
      });
    }

    const shipperRoleId = roleMap.get("SHIPPER");
    const paymentCollectPermissionId = permMap.get("payment:collect");
    if (shipperRoleId && paymentCollectPermissionId) {
      await tx.rolePermission.deleteMany({
        where: {
          roleId: shipperRoleId,
          permissionId: paymentCollectPermissionId,
        },
      });
    }

    // 5. Seed dịch vụ cho chi nhánh LL6-CT01 (idempotent theo branchId + name)
    // Chỉ giữ 2 dịch vụ chính thức đang hoạt động; ẩn dịch vụ cũ không xóa
    const officialServices = [
      { name: "Giặt sấy khô", unit: "kg", price: 7000, isActive: true },
      { name: "Giặt không sấy khô", unit: "kg", price: 6000, isActive: false },
      { name: "Tẩy quần hoặc áo", unit: "cái", price: 20000, isActive: true },
    ];

    for (const svc of officialServices) {
      const existingSvc = await tx.service.findFirst({
        where: { branchId: branch.id, name: svc.name },
        select: { id: true },
      });

      if (existingSvc) {
        await tx.service.update({
          where: { id: existingSvc.id },
          data: {
            unit: svc.unit,
            price: svc.price,
            minWeight: null,
            roundingRule: "NONE",
            surcharge: 0,
            isActive: svc.isActive,
          },
        });
      } else {
        await tx.service.create({
          data: {
            branchId: branch.id,
            name: svc.name,
            unit: svc.unit,
            price: svc.price,
            minWeight: null,
            roundingRule: "NONE",
            surcharge: 0,
            isActive: svc.isActive,
          },
        });
      }
    }
  }, { timeout: 20000 });

  console.log("Seed dữ liệu kinh doanh Ly Ly 6 hoàn tất (Branch, Roles, Permissions, Services).");
}

main()
  .catch((error) => {
    console.error("Lỗi khi chạy seed:", error instanceof Error ? error.message : "Unknown error");
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
