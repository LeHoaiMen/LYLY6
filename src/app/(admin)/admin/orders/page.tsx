"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatOrderPlacedAt, formatVND } from "@/lib/format";
import { Plus, Search, Eye, Trash2, AlertCircle } from "lucide-react";
import { ArchiveButton } from "@/components/admin/ArchiveButton";
import {
  ORDER_STATUS_LABELS,
  orderStatusLabel,
} from "@/lib/orders/status-labels";
import {
  PROCESSING_DISPLAY_LABELS,
  PROCESSING_DISPLAY_STAGES,
  processingDisplayLabel,
} from "@/lib/orders/processing";

interface ServiceOption {
  id: string;
  name: string;
  unit: string;
  price: number;
}

interface OrderItemDraft {
  serviceId: string;
  actualWeight: string;
}

interface OrderItemRow {
  id: string;
  serviceName: string;
  actualWeight: string | null;
  billableWeight: string | null;
  subtotal: number;
}

interface OrderRow {
  id: string;
  orderCode: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  customer: { fullName: string; phone: string | null };
  customerPhoneSuffix: string | null;
  processing: { status: string; requiresDrying: boolean; updatedAt: string } | null;
  items: OrderItemRow[];
  deletedAt: string | null;
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const submitLock = useRef(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [processingFilter, setProcessingFilter] = useState("ALL");
  const [date, setDate] = useState("");
  const [archived, setArchived] = useState(false);
  const [notice, setNotice] = useState("");

  // Form tạo đơn tại quầy
  const [showCreate, setShowCreate] = useState(false);
  const [customerPhoneSuffix, setCustomerPhoneSuffix] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<OrderItemDraft[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (status !== "ALL") params.set("status", status);
      if (processingFilter !== "ALL") params.set("processing", processingFilter);
      if (date) params.set("date", date);
      if (archived) params.set("archived", "1");

      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setOrders(data.orders ?? []);
      } else {
        setOrders([]);
        setNotice(data.error ?? "Không tải được danh sách đơn hàng");
      }
    } finally {
      setLoading(false);
    }
  }, [q, status, processingFilter, date, archived]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      await fetchOrders();
      const response = await fetch("/api/admin/services");
      const data = await response.json();
      const list: ServiceOption[] = data.services ?? [];
      if (!cancelled) {
        setServices(list);
        if (list.length > 0) {
          setItems([{ serviceId: list[0].id, actualWeight: "1" }]);
        }
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fetchOrders]);

  const serviceMap = new Map(services.map((s) => [s.id, s]));

  const estimatedTotal = items.reduce((sum, item) => {
    const svc = serviceMap.get(item.serviceId);
    const qty = parseFloat(item.actualWeight) || 0;
    if (!svc || qty <= 0) return sum;
    return sum + Math.round(qty * svc.price);
  }, 0);

  function addItemRow() {
    if (services.length === 0) return;
    setItems([...items, { serviceId: services[0].id, actualWeight: "1" }]);
  }

  function removeItemRow(index: number) {
    setItems(items.filter((_, idx) => idx !== index));
  }

  function updateItemRow(index: number, field: keyof OrderItemDraft, value: string) {
    setItems(
      items.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (submitLock.current) return;
    setFormError(null);
    submitLock.current = true;
    setSubmitting(true);

    try {
      const payload = {
        customerPhoneSuffix,
        customerName,
        notes: notes || undefined,
        deliveryType: "DROP_OFF",
        items: items.map((i) => ({
          serviceId: i.serviceId,
          actualWeight: parseFloat(i.actualWeight),
        })),
      };

      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Không thể tạo đơn hàng");
        return;
      }

      setCustomerPhoneSuffix("");
      setCustomerName("");
      setNotes("");
      if (services.length > 0) {
        setItems([{ serviceId: services[0].id, actualWeight: "1" }]);
      }
      setShowCreate(false);
      fetchOrders();
    } catch {
      setFormError("Lỗi kết nối máy chủ");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý Đơn hàng</h1>
          <p className="text-sm text-slate-600 mt-1">
            Tiếp nhận đơn tại quầy, tra cứu mã đơn, tên khách hoặc 3 số cuối SĐT.
          </p>
        </div>
        <Button
          onClick={() => setShowCreate(!showCreate)}
          className="bg-sky-600 hover:bg-sky-700 text-white"
        >
          <Plus className="h-4 w-4 mr-2" />
          Tạo đơn tại quầy
        </Button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Chế độ danh sách đơn">
        <Button
          size="sm"
          variant={archived ? "outline" : "default"}
          onClick={() => { setArchived(false); setNotice(""); }}
        >
          Đơn đang hoạt động
        </Button>
        <Button
          size="sm"
          variant={archived ? "default" : "outline"}
          onClick={() => { setArchived(true); setNotice(""); }}
        >
          Đơn đã lưu trữ
        </Button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateOrder}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-5 shadow-xs"
        >
          <h2 className="font-semibold text-lg text-slate-900">
            Tiếp nhận đơn tại quầy
          </h2>

          {formError && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                3 Số cuối SĐT khách hàng *
              </label>
              <input
                type="text"
                required
                inputMode="numeric"
                pattern="[0-9]{3}"
                maxLength={3}
                placeholder="Nhập 3 số cuối SĐT"
                value={customerPhoneSuffix}
                onChange={(e) => setCustomerPhoneSuffix(e.target.value.replace(/\D/g, "").slice(0, 3))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tên khách hàng *
              </label>
              <input
                type="text"
                required
                placeholder="Nhập tên khách hàng"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">
                Danh sách dịch vụ *
              </label>
              <Button type="button" size="sm" variant="outline" onClick={addItemRow}>
                + Thêm dịch vụ
              </Button>
            </div>

            {items.map((item, idx) => {
              const svc = serviceMap.get(item.serviceId);
              const qty = parseFloat(item.actualWeight) || 0;
              const lineTotal = svc && qty > 0 ? Math.round(qty * svc.price) : 0;

              return (
                <div
                  key={idx}
                  className="grid gap-3 sm:grid-cols-12 items-center bg-slate-50 p-3 rounded-lg border border-slate-200"
                >
                  <div className="sm:col-span-5">
                    <select
                      value={item.serviceId}
                      onChange={(e) => updateItemRow(idx, "serviceId", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({formatVND(s.price)}/{s.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={item.actualWeight}
                      onChange={(e) => updateItemRow(idx, "actualWeight", e.target.value)}
                      placeholder={`Số ${svc?.unit ?? "kg"}`}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3 text-sm font-medium text-slate-900">
                    {formatVND(lineTotal)}
                  </div>
                  <div className="sm:col-span-1 text-right">
                    {items.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removeItemRow(idx)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Ghi chú đơn hàng
            </label>
            <input
              type="text"
              placeholder="Ví dụ: Giặt riêng đồ trắng, không dùng nước xả..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-3 border-t border-slate-200">
            <div className="text-base font-semibold text-slate-900">
              Tổng tiền: <span className="text-sky-600 text-lg">{formatVND(estimatedTotal)}</span>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={submitting || items.length === 0}
                className="bg-sky-600 hover:bg-sky-700 text-white"
              >
                {submitting ? "Đang tạo đơn..." : "Xác nhận tạo đơn"}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Bộ lọc */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchOrders();
        }}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Mã đơn, tên khách hoặc 3 số cuối SĐT..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">Tất cả trạng thái</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={processingFilter}
          onChange={(e) => setProcessingFilter(e.target.value)}
          aria-label="Lọc theo tiến độ giặt sấy"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">Mọi tiến độ giặt sấy</option>
          {PROCESSING_DISPLAY_STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {PROCESSING_DISPLAY_LABELS[stage]}
            </option>
          ))}
        </select>
        <div className="flex min-w-0 gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <Button type="submit" variant="outline" className="shrink-0">
            Lọc
          </Button>
        </div>
      </form>

      {/* Bảng đơn hàng */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Mã đơn</th>
              <th className="px-4 py-3 font-medium">Khách hàng</th>
              <th className="px-4 py-3 font-medium">Khối lượng</th>
              <th className="px-4 py-3 font-medium">Tổng tiền</th>
              <th className="px-4 py-3 font-medium">Trạng thái</th>
              <th className="px-4 py-3 font-medium">Tiến độ giặt sấy</th>
              <th className="px-4 py-3 font-medium">Ngày đặt đơn</th>
              <th className="px-4 py-3 font-medium text-right">Chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Chưa có đơn hàng nào.
                </td>
              </tr>
            ) : (
              orders.map((o) => {
                const totalWeight = o.items.reduce(
                  (sum, it) => sum + Number(it.actualWeight ?? 0),
                  0
                );
                return (
                  <tr
                    key={o.id}
                    onClick={() => router.push(`/admin/orders/${o.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/admin/orders/${o.id}`);
                      }
                    }}
                    tabIndex={0}
                    role="link"
                    aria-label={`Xem đơn hàng ${o.orderCode}`}
                    className="cursor-pointer transition-colors hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-600"
                  >
                    <td className="px-4 py-3 font-medium text-sky-700">{o.orderCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{o.customer.fullName}</div>
                      <div className="text-xs text-slate-500">{o.customer.phone ?? (o.customerPhoneSuffix ? `Khách tại quầy · ***${o.customerPhoneSuffix}` : "Khách vãng lai")}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{totalWeight.toFixed(2)} kg</td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {o.totalAmount > 0 ? formatVND(o.totalAmount) : "Chờ báo giá"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {orderStatusLabel(o.status)}
                      </span>
                      {o.deletedAt && (
                        <span className="ml-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                          Đã lưu trữ
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
                        {processingDisplayLabel(o.processing?.status)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      <span className="block">{formatOrderPlacedAt(o.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link href={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="ghost">
                            <Eye className="h-4 w-4 mr-1" />
                            Xem
                          </Button>
                        </Link>
                        <ArchiveButton
                          kind="orders"
                          id={o.id}
                          label={`đơn ${o.orderCode}`}
                          archived={Boolean(o.deletedAt)}
                          onDone={fetchOrders}
                          onSuccess={setNotice}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
