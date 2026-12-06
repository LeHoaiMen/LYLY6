"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { calculateCompletionPricing, type CompletionPricingItem } from "@/lib/orders/processing-pricing";
import {
  PROCESSING_DISPLAY_LABELS,
  PROCESSING_DISPLAY_STAGES,
  processingDisplayLabel,
  toProcessingDisplayStatus,
  toStoredProcessingStatus,
  type ProcessingDisplayStatus,
} from "@/lib/orders/processing";

export interface ProcessingHistoryItem {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  isPublic: boolean;
  createdAt: string;
  changedBy: { fullName: string };
}

function nextStageAfter(status: ProcessingDisplayStatus): ProcessingDisplayStatus | null {
  const index = PROCESSING_DISPLAY_STAGES.indexOf(status);
  return PROCESSING_DISPLAY_STAGES[index + 1] ?? null;
}

export function OrderProcessingSection({
  orderId,
  disabled,
  requiresDrying,
  initialStatus,
  initialHistory,
  items,
  initialWeights,
  deliveryFee,
  discount,
  paidAmount,
}: {
  orderId: string;
  disabled: boolean;
  requiresDrying: boolean;
  initialStatus: string | null;
  initialHistory: ProcessingHistoryItem[];
  items: CompletionPricingItem[];
  initialWeights: Record<string, string | null>;
  deliveryFee: number;
  discount: number;
  paidAmount: number;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<ProcessingDisplayStatus>(() =>
    toProcessingDisplayStatus(initialStatus)
  );
  const [history, setHistory] = useState(initialHistory);
  const [next, setNext] = useState<ProcessingDisplayStatus | null>(() =>
    nextStageAfter(toProcessingDisplayStatus(initialStatus))
  );
  const [note, setNote] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((item) => [item.id, initialWeights[item.id] ?? ""]))
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const availableStages = next ? PROCESSING_DISPLAY_STAGES.slice(PROCESSING_DISPLAY_STAGES.indexOf(status) + 1) : [];
  const isCompletion = next === "COMPLETED";
  const weightsValid = items.every(
    (item) => weights[item.id]?.trim() !== "" && Number(weights[item.id]) > 0
  );
  const preview = isCompletion && weightsValid
    ? calculateCompletionPricing(
        items,
        Object.fromEntries(items.map((item) => [item.id, Number(weights[item.id])])),
        deliveryFee,
        discount,
        paidAmount
      )
    : null;

  async function save() {
    if (disabled || saving || !next) return;
    if (isCompletion && !preview) return;
    const message = isCompletion
      ? `Xác nhận hoàn tất xử lý và chốt tổng tiền ${formatVND(preview!.total)}?`
      : `Xác nhận cập nhật tiến độ thành “${PROCESSING_DISPLAY_LABELS[next]}”?`;
    if (!window.confirm(message)) return;
    setSaving(true);
    setError("");
    try {
      const url = isCompletion
        ? `/api/admin/orders/${orderId}/processing/complete-price`
        : `/api/admin/orders/${orderId}/processing`;
      const body = isCompletion
        ? {
            items: items.map((item) => ({
              id: item.id,
              actualWeight: Number(weights[item.id]),
            })),
            note: note.trim() || undefined,
            isPublic,
            confirmed: true,
          }
        : {
            status: toStoredProcessingStatus(next),
            note: note.trim() || undefined,
            isPublic,
            confirmed: true,
          };
      const response = await fetch(url, {
        method: isCompletion ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể cập nhật tiến độ");
      const updated = toProcessingDisplayStatus(data.processing.status);
      setStatus(updated);
      setNext(nextStageAfter(updated));
      setHistory((current) => [data.history, ...current]);
      setNote("");
      setIsPublic(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể cập nhật tiến độ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-sky-200 bg-white p-5 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Tiến độ giặt/sấy</h2>
        <p className="mt-1 text-sm text-slate-600">
          Trạng thái hiện tại: <strong>{PROCESSING_DISPLAY_LABELS[status]}</strong>
          {!requiresDrying && " · Đơn không cần sấy"}
        </p>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Các bước xử lý">
        {PROCESSING_DISPLAY_STAGES.map((stage) => (
          <span
            key={stage}
            className={`rounded-full px-3 py-1 text-xs ${
              stage === status ? "bg-sky-700 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {PROCESSING_DISPLAY_LABELS[stage]}
          </span>
        ))}
      </div>
      {isCompletion && !disabled && (
        <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/60 p-3">
          <p className="text-sm font-medium text-slate-800">
            Chốt cân nặng và giá cuối cùng
          </p>
          <p className="text-xs text-slate-600">
            Giá được tính từ đơn giá đã lưu của đơn, không dùng bảng giá hiện tại.
          </p>
          {items.map((item) => (
            <div key={item.id} className="grid gap-2 rounded-lg bg-white p-2 sm:grid-cols-[1fr_120px_auto]">
              <div className="min-w-0 text-sm text-slate-700">
                <span className="block truncate font-medium">{item.serviceName}</span>
                <span className="block text-xs text-slate-500">
                  Đơn giá {formatVND(item.unitPrice)}/{item.unit}
                  {item.surcharge > 0 && ` · Phụ phí ${formatVND(item.surcharge)}`}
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
                aria-label={`Khối lượng thực tế ${item.serviceName}`}
                placeholder="Kg thực tế"
                className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
              <span className="text-xs text-slate-500 sm:self-center">
                {item.minWeight !== null ? `Tối thiểu ${item.minWeight} ${item.unit}` : "—"}
              </span>
            </div>
          ))}
          <div className="text-sm text-slate-700">
            Giảm giá đã áp dụng: <strong>{formatVND(discount)}</strong>
          </div>
          <div className="rounded-lg bg-white p-3 text-sm font-semibold text-slate-900">
            Tổng tiền cuối cùng:{" "}
            <span className="text-sky-700">
              {preview ? formatVND(preview.total) : "Nhập khối lượng hợp lệ"}
            </span>
          </div>
        </div>
      )}

      {next && !disabled ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
          <select
            value={next}
            onChange={(event) => setNext(event.target.value as ProcessingDisplayStatus)}
            className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm"
          >
            {availableStages.map((stage) => (
              <option key={stage} value={stage}>{PROCESSING_DISPLAY_LABELS[stage]}</option>
            ))}
          </select>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            placeholder="Ghi chú (không bắt buộc)"
            className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm"
          />
          <Button onClick={save} disabled={saving || (isCompletion && !preview)}>
            {saving ? "Đang lưu…" : isCompletion ? "Hoàn tất & chốt giá" : "Cập nhật"}
          </Button>
        </div>
      ) : (
        <p
          className={`rounded-lg px-3 py-2 text-sm ${
            disabled
              ? "bg-slate-50 text-slate-600"
              : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {disabled
            ? "Đơn đã được lưu trữ; không thể cập nhật tiến độ."
            : "Đơn đã hoàn tất xử lý giặt sấy."}
        </p>
      )}
      {next && !disabled && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(event) => setIsPublic(event.target.checked)}
          />
          Cho khách hàng xem ghi chú này
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="border-t border-slate-100 pt-3">
        <h3 className="mb-2 text-sm font-medium text-slate-800">Lịch sử tiến độ</h3>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có cập nhật tiến độ.</p>
        ) : (
          <ul className="space-y-2">
            {history.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-x-3 text-sm">
                <span>
                  {item.fromStatus ? `${processingDisplayLabel(item.fromStatus)} → ` : ""}
                  <strong>{processingDisplayLabel(item.toStatus)}</strong>
                  {item.note && ` · ${item.note}`}
                  {item.isPublic && <span className="ml-2 text-xs text-emerald-700">Khách được xem</span>}
                </span>
                <span className="text-xs text-slate-500">
                  {item.changedBy.fullName} · {new Date(item.createdAt).toLocaleString("vi-VN")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
