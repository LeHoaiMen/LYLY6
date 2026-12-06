"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Search, ArrowRight, Eye } from "lucide-react";
import {
  PROCESSING_DISPLAY_LABELS,
  PROCESSING_DISPLAY_STAGES,
  processingStatusFromLegacyOrder,
  toProcessingDisplayStatus,
  toStoredProcessingStatus,
  type ProcessingDisplayStatus,
} from "@/lib/orders/processing";

interface Row {
  id: string;
  orderCode: string;
  status: string;
  customerPhoneSuffix: string | null;
  customer: { fullName: string; phone: string | null };
  items: { requiresDrying: boolean }[];
  processing: { status: string; requiresDrying: boolean } | null;
}

function requiresDrying(order: Row) {
  return order.processing?.requiresDrying ?? order.items.some((item) => item.requiresDrying);
}

function currentStatus(order: Row): ProcessingDisplayStatus {
  return toProcessingDisplayStatus(
    order.processing?.status ?? processingStatusFromLegacyOrder(order.status, requiresDrying(order))
  );
}

function nextStage(status: ProcessingDisplayStatus): ProcessingDisplayStatus | null {
  return PROCESSING_DISPLAY_STAGES[PROCESSING_DISPLAY_STAGES.indexOf(status) + 1] ?? null;
}

export default function AdminWorkflowPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Row[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    const response = await fetch(`/api/admin/orders?${params}`);
    const data = await response.json();
    if (response.ok) setOrders(data.orders ?? []);
    else setError(data.error ?? "Không tải được đơn hàng");
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await reload();
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const visible = orders.filter((order) => filter === "ALL" || currentStatus(order) === filter);

  async function advance(order: Row) {
    const next = nextStage(currentStatus(order));
    if (!next || !window.confirm(`Xác nhận chuyển ${order.orderCode} sang “${PROCESSING_DISPLAY_LABELS[next]}”?`)) return;
    setBusy(order.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${order.id}/processing`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: toStoredProcessingStatus(next), confirmed: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể cập nhật");
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể cập nhật tiến độ");
    } finally {
      setBusy("");
    }
  }

  const filters = [
    { key: "ALL", title: "Tất cả" },
    ...PROCESSING_DISPLAY_STAGES.map((stage) => ({
      key: stage,
      title: PROCESSING_DISPLAY_LABELS[stage],
    })),
  ];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Tiến độ giặt/sấy</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cập nhật nhanh tại đây hoặc trong chi tiết đơn. Trạng thái giao nhận và thanh toán được quản lý riêng.
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={filter === item.key ? "default" : "outline"}
            onClick={() => setFilter(item.key)}
          >
            {item.title}
          </Button>
        ))}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void reload();
        }}
        className="flex max-w-lg gap-2"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Mã đơn, tên hoặc 3 số cuối SĐT"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <Button variant="outline">Tìm</Button>
      </form>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="space-y-3">
        {visible.map((order) => {
          const current = currentStatus(order);
          const upcoming = nextStage(current);
          const done = current === "COMPLETED";
          return (
            <article
              key={order.id}
              onClick={() => router.push(`/admin/orders/${order.id}`)}
              role="link"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  router.push(`/admin/orders/${order.id}`);
                }
              }}
              aria-label={`Xem đơn ${order.orderCode}`}
              className="flex cursor-pointer flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-300 hover:bg-sky-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-sky-700">
                  {order.orderCode} <span className="ml-2 text-slate-900">{order.customer.fullName}</span>
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {order.customer.phone ??
                    (order.customerPhoneSuffix ? `Khách tại quầy · ***${order.customerPhoneSuffix}` : "Khách vãng lai")}
                  {" · "}
                  {PROCESSING_DISPLAY_LABELS[current]}
                </p>
                <p className="mt-1 text-xs text-slate-500">{requiresDrying(order) ? "Có sấy" : "Chỉ giặt"}</p>
              </div>
              <div className="flex gap-2">
                <Link href={`/admin/orders/${order.id}`} onClick={(event) => event.stopPropagation()}>
                  <Button variant="outline" size="sm"><Eye className="mr-1 h-4 w-4" />Chi tiết</Button>
                </Link>
                <Button
                  size="sm"
                  disabled={done || !upcoming || busy === order.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    void advance(order);
                  }}
                >
                  {busy === order.id ? "Đang lưu…" : done || !upcoming ? "Đã hoàn tất" : (
                    <><ArrowRight className="mr-1 h-4 w-4" />{PROCESSING_DISPLAY_LABELS[upcoming]}</>
                  )}
                </Button>
              </div>
            </article>
          );
        })}
        {visible.length === 0 && (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            Không có đơn ở trạng thái này.
          </p>
        )}
      </div>
    </div>
  );
}
