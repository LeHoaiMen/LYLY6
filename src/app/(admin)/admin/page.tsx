import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";
import { getBranchScope } from "@/lib/auth/access-policies";
import { prisma } from "@/lib/db/prisma";
import { formatVND } from "@/lib/format";
import { deletedAtFilter, softDeleteReady } from "@/lib/db/soft-delete-compat";
import { ShoppingBag, Banknote, AlertCircle, Users } from "lucide-react";

export const instant = false;

function todayStartInVn() {
  const vn = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 7 * 60 * 60 * 1000);
}

function isMissingProcessingTable(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown; meta?: { table?: unknown; modelName?: unknown } };
  if (candidate.code !== "P2021") return false;
  return [candidate.meta?.table, candidate.meta?.modelName, candidate.message].some(
    (value) => typeof value === "string" && value.includes("OrderProcessing")
  );
}

async function countProcessing(scope: { branchId?: string }) {
  const legacyProcessing = (statuses: string[]) => ({
    processing: { is: null },
    status: { in: statuses as never[] },
  });
  const processingIn = (statuses: string[]) => ({
    processing: { is: { status: { in: statuses as never[] } } },
  });

  try {
    // Các mốc trung gian WASHED/DRYING/DRIED đều gộp vào “Đang giặt”.
    const [washing, completed] = await Promise.all([
      prisma.order.count({
        where: {
          ...scope,
          OR: [
            processingIn(["WASHING", "WASHED", "DRYING", "DRIED"]),
            legacyProcessing(["WASHING", "DRYING", "FOLDING"]),
          ],
        },
      }),
      prisma.order.count({
        where: {
          ...scope,
          OR: [processingIn(["COMPLETED"]), legacyProcessing(["READY", "COMPLETED"])],
        },
      }),
    ]);
    return { washing, completed };
  } catch (error) {
    // The feature migration may not yet be present in the target database.
    // Preserve useful legacy counts without hiding unrelated Prisma failures.
    if (!isMissingProcessingTable(error)) throw error;
    const [washing, completed] = await Promise.all([
      prisma.order.count({ where: { ...scope, status: { in: ["WASHING", "DRYING", "FOLDING"] } } }),
      prisma.order.count({ where: { ...scope, status: { in: ["READY", "COMPLETED"] } } }),
    ]);
    return { washing, completed };
  }
}

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();
  if (!user || !["ADMIN", "MANAGER"].includes(user.role)) {
    redirect(user?.role === "SHIPPER" ? "/admin/deliveries" : "/admin/orders");
  }

  const branchId = getBranchScope(user);
  const ready = await softDeleteReady();
  const scope = branchId ? { branchId } : {};
  // Chỉ số vận hành không tính đơn/hồ sơ đã lưu trữ (khi cột đã tồn tại).
  const activeScope = { ...scope, ...deletedAtFilter(ready) };
  const [
    totalOrders,
    activeOrders,
    totalCustomers,
    revenueAgg,
    debtAgg,
    newToday,
    waitingConfirm,
    waitingDelivery,
    processingCounts,
  ] = await Promise.all([
    prisma.order.count({ where: activeScope }),
    prisma.order.count({ where: { ...activeScope, status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
    prisma.customerProfile.count({
      where: {
        ...deletedAtFilter(ready),
        ...(branchId
          ? { orders: { some: { branchId, ...deletedAtFilter(ready) } } }
          : {}),
      },
    }),
    prisma.order.aggregate({ where: activeScope, _sum: { paidAmount: true } }),
    prisma.order.aggregate({ where: activeScope, _sum: { debtAmount: true } }),
    prisma.order.count({ where: { ...activeScope, createdAt: { gte: todayStartInVn() } } }),
    prisma.order.count({ where: { ...activeScope, status: "PENDING_CONFIRMATION" } }),
    prisma.order.count({ where: { ...activeScope, OR: [{ status: { in: ["READY", "DELIVERING"] } }, { deliveryTasks: { some: { status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] } } } }] } }),
    countProcessing(activeScope),
  ]);

  const cards = [
    ["Đơn mới hôm nay", newToday],
    ["Chờ xác nhận", waitingConfirm],
    ["Đang giặt", processingCounts.washing],
    ["Hoàn tất xử lý", processingCounts.completed],
    ["Chờ giao/nhận", waitingDelivery],
  ] as const;
  const stats = [
    { label: "Tổng đơn hàng", value: totalOrders.toString(), sub: `${activeOrders} đơn chưa hoàn tất`, icon: ShoppingBag },
    { label: "Tiền thực thu", value: formatVND(revenueAgg._sum.paidAmount ?? 0), sub: "Thu thực tế từ đơn hàng", icon: Banknote },
    { label: "Công nợ hiện tại", value: formatVND(debtAgg._sum.debtAmount ?? 0), sub: "Số tiền còn phải thu", icon: AlertCircle },
    { label: "Khách hàng", value: totalCustomers.toString(), sub: "Hồ sơ thuộc phạm vi chi nhánh", icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard tổng quan</h1>
        <p className="mt-1 text-sm text-slate-600">Theo dõi vận hành theo phạm vi chi nhánh được phân quyền.</p>
      </div>
      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Vận hành hôm nay</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {cards.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></div>)}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Tổng quan &amp; tài chính</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => { const Icon = item.icon; return <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-600">{item.label}</span><Icon className="h-4 w-4 text-sky-600" /></div><div className="mt-3 text-2xl font-bold text-slate-900">{item.value}</div><p className="mt-1 text-xs text-slate-500">{item.sub}</p></div>; })}
        </div>
      </section>
    </div>
  );
}
