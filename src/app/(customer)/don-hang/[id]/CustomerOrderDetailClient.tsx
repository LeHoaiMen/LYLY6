"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import BottomNavigation from "@/components/customer/BottomNavigation";
import { ShopContactLinks } from "@/components/brand/ShopContactLinks";
import { formatVND } from "@/lib/format";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  MapPin,
  Package,
  RefreshCw,
  Truck,
} from "lucide-react";

interface OrderDetail {
  id: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  deliveryType: string;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  createdAt: string;
  updatedAt: string;
  notes?: string | null;
  items: {
    id: string;
    serviceName: string;
    unit: string;
    unitPrice?: number;
    estimatedWeight: string | null;
    actualWeight: string | null;
    subtotal: number;
  }[];
  addresses: {
    addressType: string;
    fullAddress: string;
    latitude: string | null;
    longitude: string | null;
    locationNotes: string | null;
  }[];
  deliveryTasks: {
    taskType: string;
    status: string;
    history?: { id: string; fromStatus: string | null; toStatus: string; createdAt: string }[];
  }[];
  statusHistory?: {
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }[];
  paymentTransactions?: {
    id: string;
    type: string;
    method: string;
    amount: number;
    createdAt: string;
  }[];
  processing: {
    status: string;
    requiresDrying: boolean;
    updatedAt: string;
    history: {
      id: string;
      fromStatus: string | null;
      toStatus: string;
      note: string | null;
      createdAt: string;
    }[];
  } | null;
}

type LoadState = "loading" | "ready" | "error" | "not_found";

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

const PROCESSING_LABELS: Record<string, string> = {
  WAITING_FOR_WASH: "Chờ giặt",
  WASHING: "Đang giặt",
  WASHED: "Đã giặt",
  DRYING: "Đang sấy",
  DRIED: "Đã sấy",
  COMPLETED: "Hoàn tất xử lý",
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

const DELIVERY_TYPE_LABELS: Record<string, string> = {
  DROP_OFF: "Mang đồ đến cửa hàng",
  PICKUP_DELIVERY: "Nhận và giao tận nhà",
};

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const loadOrder = useCallback(async () => {
    setState("loading");
    setError(null);
    try {
      const response = await fetch(`/api/customer/orders/${encodeURIComponent(id)}`);
      if (response.status === 404) {
        setState("not_found");
        return;
      }
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error ?? "Không tải được đơn hàng");
      }
      setOrder(data.order as OrderDetail);
      setState("ready");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không tải được đơn hàng. Vui lòng thử lại."
      );
      setState("error");
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await loadOrder();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadOrder, reloadKey]);

  const history = order?.processing?.history ?? [];
  const steps = order?.processing
    ? [
        "WAITING_FOR_WASH",
        "WASHING",
        "WASHED",
        ...(order.processing.requiresDrying ? ["DRYING", "DRIED"] : []),
        "COMPLETED",
      ]
    : [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo href="/" imageSize={40} />
          <h1 className="text-base font-bold sm:text-lg">Chi tiết đơn hàng</h1>
          <Link
            href="/don-hang"
            className="flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-sm font-medium text-sky-700 hover:bg-sky-50"
          >
            <ArrowLeft className="h-4 w-4" /> Danh sách
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-10 pt-5 sm:px-6 sm:pt-6">
        {state === "loading" && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            <RefreshCw className="h-4 w-4 animate-spin" /> Đang tải chi tiết đơn hàng...
          </div>
        )}

        {state === "not_found" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <Package className="mx-auto mb-3 h-8 w-8 text-sky-500" />
            <p className="font-medium">Không tìm thấy đơn hàng.</p>
            <p className="mt-1 text-xs text-slate-500">
              Đơn hàng không tồn tại hoặc không thuộc tài khoản của bạn.
            </p>
            <Link href="/don-hang" className="mt-4 inline-block">
              <Button className="min-h-[44px] bg-[#2563EB] text-white">
                Về danh sách đơn hàng
              </Button>
            </Link>
          </div>
        )}

        {state === "error" && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <AlertCircle className="mx-auto mb-2 h-6 w-6 text-red-600" />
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

        {state === "ready" && order && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm text-slate-500">Đơn hàng</p>
                  <p className="text-xl font-bold text-[#2563EB]">{order.orderCode}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Ngày tạo: {formatDateTime(order.createdAt)}
                  </p>
                </div>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
                  {STATUS_LABELS[order.status] ?? "Trạng thái đang cập nhật"}
                </span>
              </div>
              {order.notes && (
                <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600">
                  Ghi chú: {order.notes}
                </p>
              )}
            </section>

            {/* Tiến trình xử lý thật từ lịch sử */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h2 className="text-base font-semibold">Tiến trình xử lý</h2>
              {order.processing ? (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {steps.map((step) => {
                      const reached =
                        history.some((event) => event.toStatus === step) ||
                        order.processing?.status === step;
                      return (
                        <span
                          key={step}
                          className={`rounded-full px-3 py-1 text-xs ${
                            reached
                              ? "bg-[#DBEAFE] font-medium text-[#2563EB]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {reached && <Check className="mr-1 inline h-3 w-3" />}
                          {PROCESSING_LABELS[step] ?? step}
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-sm">
                    <span className="text-slate-500">Hiện tại:</span>{" "}
                    <strong>
                      {PROCESSING_LABELS[order.processing.status] ?? "Đang cập nhật"}
                    </strong>
                    {!order.processing.requiresDrying && " · Đơn không cần sấy"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Cập nhật gần nhất: {formatDateTime(order.processing.updatedAt)}
                  </p>
                  {history.length > 0 ? (
                    <ol className="mt-4 space-y-3 border-l-2 border-[#DBEAFE] pl-4">
                      {history.map((event) => (
                        <li key={event.id} className="relative">
                          <span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#2563EB]" />
                          <p className="text-sm font-medium">
                            {PROCESSING_LABELS[event.toStatus] ?? "Đang cập nhật"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDateTime(event.createdAt)}
                          </p>
                          {event.note && (
                            <p className="mt-0.5 text-xs text-slate-600">
                              {event.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      Đơn chưa có bản ghi tiến độ chi tiết.
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-600">
                  Đơn được tạo trước khi có nhật ký tiến độ. Trạng thái hiện tại:{" "}
                  {STATUS_LABELS[order.status] ?? "Trạng thái đang cập nhật"}.
                </p>
              )}
            </section>

            {order.statusHistory && order.statusHistory.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h2 className="text-base font-semibold">Lịch sử trạng thái đơn</h2>
                <ol className="mt-3 space-y-2 border-l-2 border-[#DBEAFE] pl-4 text-sm">
                  {order.statusHistory.map((event) => (
                    <li key={event.id} className="relative">
                      <span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#2563EB]" />
                      <p className="font-medium">
                        {STATUS_LABELS[event.toStatus] ?? "Trạng thái đang cập nhật"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(event.createdAt)}
                      </p>
                      {event.note && (
                        <p className="text-xs text-slate-600">{event.note}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Dịch vụ & tiền */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h2 className="text-base font-semibold">Dịch vụ và thanh toán</h2>
              <div className="mt-3 space-y-2">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 text-sm last:border-0"
                  >
                    <div>
                      <p className="font-medium">{item.serviceName}</p>
                      <p className="text-xs text-slate-500">
                        {item.actualWeight
                          ? `${Number(item.actualWeight)} ${item.unit} (thực tế)`
                          : item.estimatedWeight
                          ? `${Number(item.estimatedWeight)} ${item.unit} (ước tính)`
                          : "Chờ cân đo"}
                        {typeof item.unitPrice === "number"
                          ? ` · Đơn giá: ${formatVND(item.unitPrice)} / ${item.unit}`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold">
                      {item.subtotal > 0 ? formatVND(item.subtotal) : "Chờ cân đo"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
                <p>
                  <span className="text-slate-500">Hình thức:</span>{" "}
                  {DELIVERY_TYPE_LABELS[order.deliveryType] ?? order.deliveryType}
                </p>
                <p>
                  <span className="text-slate-500">Thanh toán:</span>{" "}
                  {PAYMENT_LABELS[order.paymentStatus] ?? "Đang cập nhật"}
                </p>
                <p>
                  <span className="text-slate-500">Tổng:</span>{" "}
                  {order.totalAmount > 0 ? formatVND(order.totalAmount) : "Chờ cân đo"}
                </p>
                <p>
                  <span className="text-slate-500">Đã trả:</span>{" "}
                  {formatVND(order.paidAmount)} ·{" "}
                  <span className="text-slate-500">Còn lại:</span>{" "}
                  {formatVND(order.debtAmount)}
                </p>
              </div>
              {order.paymentTransactions && order.paymentTransactions.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold">Lịch sử thanh toán</h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {order.paymentTransactions.map((tx) => (
                      <li key={tx.id} className="flex justify-between gap-3">
                        <span>
                          {tx.type === "PAYMENT" ? "Thu tiền" : "Hoàn tiền"} ·{" "}
                          {tx.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"} ·{" "}
                          {formatDateTime(tx.createdAt)}
                        </span>
                        <span>{formatVND(tx.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Giao nhận */}
            {(order.addresses.length > 0 || order.deliveryTasks.length > 0) && (
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-[#2563EB]" />
                  <h2 className="text-base font-semibold">Nhận và giao đồ</h2>
                </div>
                {order.deliveryTasks.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {order.deliveryTasks.map((task, index) => (
                      <span
                        key={`${task.taskType}-${index}`}
                        className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs text-amber-700"
                      >
                        {task.taskType === "PICKUP" ? "Lấy đồ" : "Giao đồ"}:{" "}
                        {DELIVERY_LABELS[task.status] ?? "Đang cập nhật"}
                      </span>
                    ))}
                  </div>
                )}
                {order.deliveryTasks.some((task) => task.history && task.history.length > 0) && (
                  <ul className="mt-3 space-y-1 text-xs text-slate-600">
                    {order.deliveryTasks.flatMap((task, index) =>
                      (task.history ?? []).map((event) => (
                        <li key={`${task.taskType}-${index}-${event.id}`}>
                          {task.taskType === "PICKUP" ? "Lấy đồ" : "Giao đồ"}:{" "}
                          {DELIVERY_LABELS[event.toStatus] ?? "Đang cập nhật"} ·{" "}
                          {formatDateTime(event.createdAt)}
                        </li>
                      ))
                    )}
                  </ul>
                )}
                <div className="mt-3 space-y-3">
                  {order.addresses.map((address) => (
                    <div
                      key={address.addressType}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                    >
                      <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
                        <MapPin className="h-4 w-4 text-[#2563EB]" />
                        {address.addressType === "PICKUP" ? "Vị trí lấy đồ" : "Vị trí giao đồ"}
                      </p>
                      <p className="mt-1 text-sm">{address.fullAddress}</p>
                      {address.locationNotes && (
                        <p className="mt-1 text-xs text-slate-600">
                          Ghi chú: {address.locationNotes}
                        </p>
                      )}
                      {address.latitude && address.longitude && (
                        <a
                          href={`https://www.google.com/maps?q=${address.latitude},${address.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-block text-sm font-medium text-[#2563EB] underline"
                        >
                          Mở vị trí trên bản đồ
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h2 className="text-base font-semibold">Cần hỗ trợ?</h2>
              <p className="mt-1 text-sm text-slate-600">
                Liên hệ cửa hàng nếu bạn cần giải đáp về đơn hàng này.
              </p>
              <div className="mt-3">
                <ShopContactLinks compact />
              </div>
            </section>

            <Link
              href="/don-hang"
              className="flex min-h-[48px] items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-medium text-[#2563EB] hover:border-sky-300"
            >
              Về danh sách đơn hàng
            </Link>
          </>
        )}
      </main>

      <BottomNavigation />
    </div>
  );
}
