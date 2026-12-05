"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { BackLink } from "@/components/ui/back-link";
import { formatVND } from "@/lib/format";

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

export default function CustomerOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<CustomerOrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/customer/orders")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-4xl space-y-6">
        <BrandLogo href="/" imageSize={42} />
        <div className="flex items-center justify-between">
          <div>
            <BackLink href="/">Trang chủ Ly Ly 6</BackLink>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              Đơn hàng của tôi
            </h1>
          </div>
          <Link href="/dat-lich">
            <Button className="bg-sky-600 hover:bg-sky-700 text-white">
              + Đặt lịch mới
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            Đang tải đơn hàng...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">Bạn chưa có đơn hàng nào.</p>
            <Link href="/dat-lich">
              <Button className="bg-sky-600 text-white">Đặt lịch giặt sấy ngay</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                onClick={() => router.push(`/don-hang/${order.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/don-hang/${order.id}`);
                  }
                }}
                role="link"
                tabIndex={0}
                aria-label={`Xem chi tiết đơn ${order.orderCode}`}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs transition-colors hover:border-sky-300 hover:bg-sky-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="font-semibold text-sky-700">{order.orderCode}</span>
                    <span className="ml-3 text-xs text-slate-500">
                      {new Date(order.createdAt).toLocaleString("vi-VN")}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs font-medium">
                    <span className="rounded-full bg-sky-50 text-sky-700 px-2.5 py-0.5 border border-sky-200">
                      Đơn hàng: {order.status}
                    </span>
                    {order.processing && <span className="rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-0.5 border border-emerald-200">Xử lý: {order.processing.status}</span>}
                    <span className="rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5">
                      Thanh toán: {order.paymentStatus}
                    </span>
                    {order.deliveryTasks.length > 0 && (
                      <span className="rounded-full bg-amber-50 text-amber-700 px-2.5 py-0.5 border border-amber-200">
                        Giao nhận: {order.deliveryTasks[0].status}
                      </span>
                    )}
                  </div>
                </div>

                {order.processing && <div className="border-t border-slate-100 pt-3"><h2 className="text-sm font-semibold text-slate-800">Tiến độ xử lý</h2><ol className="mt-2 flex flex-wrap gap-2 text-xs">{["WAITING_FOR_WASH", "WASHING", "WASHED", ...(order.processing.requiresDrying ? ["DRYING", "DRIED"] : []), "COMPLETED"].map((step) => { const reached = order.processing!.history.some((entry) => entry.toStatus === step) || order.processing!.status === step; const labels: Record<string, string> = { WAITING_FOR_WASH: "Chờ giặt", WASHING: "Đang giặt", WASHED: "Đã giặt", DRYING: "Đang sấy", DRIED: "Đã sấy", COMPLETED: "Hoàn tất" }; return <li key={step} className={`rounded-full px-2.5 py-1 ${reached ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-500"}`}>{labels[step]}</li>; })}</ol><div className="mt-2 space-y-1">{order.processing.history.map((entry) => <p key={entry.id} className="text-xs text-slate-500">{new Date(entry.createdAt).toLocaleString("vi-VN")}{entry.note ? ` · ${entry.note}` : ""}</p>)}</div><p className="mt-1 text-xs text-slate-500">Cập nhật gần nhất: {new Date(order.processing.updatedAt).toLocaleString("vi-VN")}</p></div>}

                <div className="text-sm text-slate-700 space-y-1">
                  {order.items.map((item) => (
                    <div key={item.id}>
                      • {item.serviceName}:{" "}
                      {item.actualWeight
                        ? `${Number(item.actualWeight)} ${item.unit} (thực tế)`
                        : `${Number(item.estimatedWeight ?? 0)} ${item.unit} (ước tính)`}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-sm">
                  <span className="text-slate-600">
                    {order.deliveryType === "PICKUP_DELIVERY"
                      ? "Lấy & giao tận nhà"
                      : "Tự mang đến cửa hàng"}
                  </span>
                  <div className="font-semibold text-slate-900">
                    {order.totalAmount > 0
                      ? `Tổng: ${formatVND(order.totalAmount)} (Đã trả: ${formatVND(order.paidAmount)})`
                      : "Chờ nhân viên cân đo & báo giá"}
                  </div>
                </div>
                <div className="flex justify-end"><Link href={`/don-hang/${order.id}`} onClick={(e) => e.stopPropagation()}><Button variant="outline" size="sm">Xem chi tiết &amp; tiến độ</Button></Link></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
