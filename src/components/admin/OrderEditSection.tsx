"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { calculateBillableWeight, calculateItemSubtotal } from "@/lib/pricing";
import { AlertCircle, Pencil } from "lucide-react";

interface EditItem {
  id: string;
  serviceName: string;
  unit: string;
  unitPrice: number;
  minWeight: number | null;
  roundingRule: string;
  surcharge: number;
  actualWeight: string | null;
}

export function OrderEditSection({
  orderId,
  disabled,
  status,
  notes,
  customerName,
  customerAddress,
  customerLocked,
  items,
  deliveryFee,
  discount,
  totalAmount,
  paidAmount,
}: {
  orderId: string;
  disabled: boolean;
  status: string;
  notes: string | null;
  customerName: string;
  customerAddress: string | null;
  customerLocked: boolean;
  items: EditItem[];
  deliveryFee: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [nextNotes, setNextNotes] = useState(notes ?? "");
  const [nextName, setNextName] = useState(customerName);
  const [nextAddress, setNextAddress] = useState(customerAddress ?? "");
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.actualWeight ?? ""]))
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const editable = !disabled && !["CANCELLED", "COMPLETED"].includes(status);

  const preview = (() => {
    let subtotal = 0;
    for (const item of items) {
      const value = Number(weights[item.id]);
      if (!Number.isFinite(value) || value <= 0) return null;
      const billable = calculateBillableWeight(
        value,
        item.minWeight,
        item.roundingRule
      );
      subtotal += calculateItemSubtotal(billable, item.unitPrice, item.surcharge);
    }
    return Math.max(0, subtotal + deliveryFee - discount);
  })();

  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");

    const payload: Record<string, unknown> = {};
    if (nextNotes !== (notes ?? "")) payload.notes = nextNotes;
    if (!customerLocked) {
      if (nextName !== customerName) payload.customerFullName = nextName;
      if (nextAddress !== (customerAddress ?? "")) payload.customerAddress = nextAddress;
    }
    if (items.some((item) => Number(weights[item.id]) !== Number(item.actualWeight ?? 0))) {
      payload.items = items.map((item) => ({
        id: item.id,
        actualWeight: Number(weights[item.id]),
      }));
    }

    if (Object.keys(payload).length === 0) {
      setError("Không có thay đổi để lưu.");
      setSaving(false);
      return;
    }
    if (!window.confirm("Xác nhận lưu các thay đổi của đơn hàng?")) {
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể cập nhật đơn hàng");
      setMessage("Đã lưu thay đổi. Lịch sử chỉnh sửa đã được ghi nhận.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể cập nhật đơn hàng");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Chỉnh sửa đơn hàng</h2>
          <p className="mt-1 text-sm text-slate-600">
            Tổng tiền hiện tại: <strong>{formatVND(totalAmount)}</strong> · Đã thu:{" "}
            <strong>{formatVND(paidAmount)}</strong>
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setOpen((value) => !value)}
          disabled={!editable}
        >
          <Pencil className="mr-1 h-4 w-4" />
          {open ? "Đóng" : "Sửa đơn"}
        </Button>
      </div>

      {!editable && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          {disabled
            ? "Đơn đã được lưu trữ. Khôi phục đơn trước khi chỉnh sửa."
            : "Đơn đã hủy hoặc hoàn tất nên không còn chỉnh sửa được."}
        </p>
      )}

      {open && editable && (
        <div className="space-y-4 border-t border-slate-100 pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-700">
              Tên khách hàng
              <input
                value={nextName}
                onChange={(event) => setNextName(event.target.value)}
                disabled={customerLocked}
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
              />
            </label>
            <label className="block text-sm text-slate-700">
              Địa chỉ khách hàng
              <input
                value={nextAddress}
                onChange={(event) => setNextAddress(event.target.value)}
                disabled={customerLocked}
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
              />
            </label>
          </div>
          {customerLocked && (
            <p className="text-xs text-slate-500">
              Hồ sơ khách hàng có số điện thoại hoặc tài khoản; không chỉnh sửa qua chi tiết đơn.
            </p>
          )}

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-800">Khối lượng dịch vụ</p>
            {items.map((item) => (
              <div
                key={item.id}
                className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[2fr_1fr_auto]"
              >
                <div className="text-sm text-slate-700">
                  {item.serviceName}
                  <span className="ml-2 text-xs text-slate-500">
                    {formatVND(item.unitPrice)}/{item.unit}
                  </span>
                </div>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={weights[item.id] ?? ""}
                  onChange={(event) =>
                    setWeights((current) => ({ ...current, [item.id]: event.target.value }))
                  }
                  aria-label={`Khối lượng ${item.serviceName}`}
                  className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                />
                <span className="text-sm text-slate-500 sm:self-center">
                  {item.actualWeight === null ? "Chưa cân" : `${item.actualWeight} ${item.unit}`}
                </span>
              </div>
            ))}
          </div>

          <label className="block text-sm text-slate-700">
            Ghi chú đơn hàng
            <input
              value={nextNotes}
              onChange={(event) => setNextNotes(event.target.value)}
              maxLength={1000}
              className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>

          <p className="text-sm text-slate-700">
            Tổng tiền dự kiến:{" "}
            <strong>{preview === null ? "Chưa hợp lệ" : formatVND(preview)}</strong>
            <span className="ml-2 text-xs text-slate-500">
              Tính theo đơn giá đã chốt của đơn, không dùng bảng giá hiện tại.
            </span>
          </p>

          {error && (
            <p role="alert" className="flex items-center gap-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </p>
          )}
          {message && !error && <p className="text-sm text-emerald-700">{message}</p>}

          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={saving || preview === null}>
              {saving ? "Đang lưu…" : "Lưu thay đổi"}
            </Button>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Hủy
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
