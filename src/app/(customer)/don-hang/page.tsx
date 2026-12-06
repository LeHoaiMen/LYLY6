"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/BrandLogo";
import BottomNavigation from "@/components/customer/BottomNavigation";
import { formatVND } from "@/lib/format";
import { processingDisplayLabel } from "@/lib/orders/processing";
import {
  AlertCircle,
  CalendarCheck,
  ChevronRight,
  Package,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";

interface CustomerOrderRow {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  deliveryType: string;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  createdAt: string;
  processing: {
    status: string;
    requiresDrying: boolean;
    updatedAt: string;
    history: { id: string; toStatus: string; note: string | null; createdAt: string }[];
  } | null;
  items: {
    id: string;
    serviceName: string;
    unit: string;
    estimatedWeight: string | null;
    actualWeight: string | null;
  }[];
  deliveryTasks: {
    taskType: string;
    status: string;
    address: string;
  }[];
}

type FilterKey = "all" | "active" | "completed" | "cancelled";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "active", label: "Đang xử lý" },
  { key: "completed", label: "Đã hoàn thành" },
  { key: "cancelled", label: "Đã hủy" },
];

const STATUS_LABELS: Record<string, string> = {
  PENDING_CONFIRMATION: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  RECEIVED: "Đã nhận đồ",
  WASHING: "Đang giặt",
  DRYING: "Đang sấy",
  FOLDING: "Đang gấp",
  READY: "Sẵn sàng",
  DELIVERING: "Đang giao",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
};

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: "Chưa thanh toán",
  PARTIAL: "Thanh toán một phần",
  PAID: "Đã thanh toán",
  PARTIALLY_REFUNDED: "Hoàn tiền một phần",
  REFUNDED: "Đã hoàn tiền",
};

const DELIVERY_LABELS: Record<string, string> = {
  PENDING: "Chờ xử lý",
  ASSIGNED: "Đã phân công",
  IN_PROGRESS: "Đang thực hiện",
  COMPLETED: "Hoàn tất",
  FAILED: "Thất bại",
};

function isActiveOrder(order: CustomerOrderRow) {
  return order.status !== "COMPLETED" && order.status !== "CANCELLED";
}

function statusStyle(status: string) {
  if (status === "CANCELLED") return "bg-red-50 text-red-700 border-red-200";
  if (status === "COMPLETED") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  return "bg-blue-50 text-[#2563EB] border-blue-200";
}

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState<CustomerOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [reloadKey, setReloadKey] = useState(0);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/customer/orders");
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Không tải được đơn hàng");
      }
      const data = await response.json();
      setOrders(data.orders ?? []);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không tải được đơn hàng. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await loadOrders();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadOrders, reloadKey]);

  const visibleOrders = useMemo(() => {
    const filtered = orders.filter((order) => {
      if (filter === "active") return isActiveOrder(order);
      if (filter === "completed") return order.status === "COMPLETED";
      if (filter === "cancelled") return order.status === "CANCELLED";
      return true;
    });
    // Đơn đang xử lý hiển thị trước, sau đó đến đơn mới nhất.
    return [...filtered].sort((a, b) => {
      const activeDiff = Number(isActiveOrder(b)) - Number(isActiveOrder(a));
      if (activeDiff !== 0) return activeDiff;
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
  }, [orders, filter]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo href="/" imageSize={40} />
          <h1 className="text-base font-bold sm:text-lg">Đơn hàng của tôi</h1>
          <Link
            href="/dat-lich"
            className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50"
          >
            Đặt lịch
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-10 pt-5 sm:px-6 sm:pt-6">
        {/* Bộ lọc */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc đơn hàng">
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors ${
                  active
                    ? "border-[#2563EB] bg-[#2563EB] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            <RefreshCw className="h-4 w-4 animate-spin" /> Đang tải đơn hàng...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center">
            <div className="mb-2 flex justify-center text-red-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-sm text-red-700">{error}</p>
            <Button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 min-h-[44px] bg-[#2563EB] text-white"
            >
              <RefreshCw className="mr-2 h-4 w-4" /> Thử lại
            </Button>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <ShoppingBag className="mx-auto mb-3 h-8 w-8 text-sky-500" />
            <p className="text-sm font-medium">Bạn chưa có đơn hàng nào.</p>
            <p className="mt-1 text-xs text-slate-500">
              Đặt lịch giặt sấy để theo dõi tiến độ ngay trên điện thoại.
            </p>
            <Link href="/dat-lich" className="mt-4 inline-block">
              <Button className="min-h-[44px] bg-[#2563EB] text-white">
                <CalendarCheck className="mr-2 h-4 w-4" /> Đặt lịch ngay
              </Button>
            </Link>
          </div>
        )}

        {!loading && !error && orders.length > 0 && visibleOrders.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Không có đơn hàng nào trong nhóm này.
          </div>
        )}

        {!loading &&
          !error &&
          visibleOrders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="font-bold text-[#2563EB]">{order.orderCode}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle(order.status)}`}
                >
                  {STATUS_LABELS[order.status] ?? "Trạng thái đang cập nhật"}
                </span>
              </div>

              {/* Dịch vụ & khối lượng */}
              <div className="mt-3 space-y-1 text-sm">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3">
                    <span className="text-slate-700">{item.serviceName}</span>
                    <span className="shrink-0 text-slate-500">
                      {item.actualWeight
                        ? `${Number(item.actualWeight)} ${item.unit}`
                        : item.estimatedWeight
                        ? `${Number(item.estimatedWeight)} ${item.unit} (ước tính)`
                        : "Chờ cân đo"}
                    </span>
                  </div>
                ))}
              </div>

              {/* Trạng thái giặt / thanh toán / giao nhận */}
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {order.processing && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 border border-emerald-200">
                    Giặt sấy: {processingDisplayLabel(order.processing.status)}
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  Thanh toán:{" "}
                  {PAYMENT_LABELS[order.paymentStatus] ?? "Đang cập nhật"}
                </span>
                {order.deliveryTasks.length > 0 && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700 border border-amber-200">
                    Giao nhận:{" "}
                    {DELIVERY_LABELS[order.deliveryTasks[0].status] ?? "Đang cập nhật"}
                  </span>
                )}
              </div>

              {order.processing && (
                <p className="mt-2 text-xs text-slate-500">
                  Cập nhật tiến độ lúc:{" "}
                  {new Date(order.processing.updatedAt).toLocaleString("vi-VN")}
                </p>
              )}

              <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <span className="text-sm text-slate-600">
                  {order.deliveryType === "PICKUP_DELIVERY"
                    ? "Nhận & giao tận nhà"
                    : "Tại cửa hàng"}
                </span>
                <span className="text-right font-bold">
                  {order.totalAmount > 0
                    ? formatVND(order.totalAmount)
                    : "Chờ báo giá"}
                </span>
              </div>

              <Link
                href={`/don-hang/${order.id}`}
                className="mt-3 flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-sm font-medium text-sky-700 hover:border-sky-300"
              >
                <Package className="h-4 w-4" /> Xem chi tiết
                <ChevronRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
      </main>

      <BottomNavigation />
    </div>
  );
}
