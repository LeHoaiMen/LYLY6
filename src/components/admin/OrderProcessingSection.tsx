"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type Status = "WAITING_FOR_WASH" | "WASHING" | "WASHED" | "DRYING" | "DRIED" | "COMPLETED";
const LABELS: Record<Status, string> = {
  WAITING_FOR_WASH: "Chờ giặt",
  WASHING: "Đang giặt",
  WASHED: "Đã giặt",
  DRYING: "Đang sấy",
  DRIED: "Đã sấy xong",
  COMPLETED: "Hoàn tất xử lý",
};

export interface ProcessingHistoryItem {
  id: string;
  fromStatus: Status | null;
  toStatus: Status;
  note: string | null;
  isPublic: boolean;
  createdAt: string;
  changedBy: { fullName: string };
}

export function OrderProcessingSection({
  orderId,
  requiresDrying,
  initialStatus,
  initialHistory,
}: {
  orderId: string;
  requiresDrying: boolean;
  initialStatus: Status | null;
  initialHistory: ProcessingHistoryItem[];
}) {
  const [status, setStatus] = useState<Status>(initialStatus ?? "WAITING_FOR_WASH");
  const [history, setHistory] = useState(initialHistory);
  const [next, setNext] = useState<Status>(initialStatus ?? "WAITING_FOR_WASH");
  const [note, setNote] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const stages: Status[] = requiresDrying
    ? ["WAITING_FOR_WASH", "WASHING", "WASHED", "DRYING", "DRIED", "COMPLETED"]
    : ["WAITING_FOR_WASH", "WASHING", "WASHED", "COMPLETED"];

  async function save() {
    if (saving || !window.confirm(`Xác nhận cập nhật tiến độ thành “${LABELS[next]}”?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/processing`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, note: note.trim() || undefined, isPublic, confirmed: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể cập nhật tiến độ");
      setStatus(data.processing.status);
      setHistory((items) => [data.history, ...items]);
      setNote("");
      setIsPublic(false);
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
        <p className="mt-1 text-sm text-slate-600">Trạng thái hiện tại: <strong>{LABELS[status]}</strong>{!requiresDrying && " · Đơn không cần sấy"}</p>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Các bước xử lý">
        {stages.map((stage) => <span key={stage} className={`rounded-full px-3 py-1 text-xs ${stage === status ? "bg-sky-700 text-white" : "bg-slate-100 text-slate-600"}`}>{LABELS[stage]}</span>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
        <select value={next} onChange={(event) => setNext(event.target.value as Status)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm">
          {stages.map((stage) => <option key={stage} value={stage}>{LABELS[stage]}</option>)}
        </select>
        <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Ghi chú (không bắt buộc)" className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        <Button onClick={save} disabled={saving}>{saving ? "Đang lưu…" : "Cập nhật"}</Button>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />Cho khách hàng xem ghi chú này</label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="border-t border-slate-100 pt-3">
        <h3 className="mb-2 text-sm font-medium text-slate-800">Lịch sử tiến độ</h3>
        {history.length === 0 ? <p className="text-sm text-slate-500">Chưa có cập nhật tiến độ.</p> : <ul className="space-y-2">{history.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-x-3 text-sm"><span>{item.fromStatus ? `${LABELS[item.fromStatus]} → ` : ""}<strong>{LABELS[item.toStatus]}</strong>{item.note && ` · ${item.note}`}{item.isPublic && <span className="ml-2 text-xs text-emerald-700">Khách được xem</span>}</span><span className="text-xs text-slate-500">{item.changedBy.fullName} · {new Date(item.createdAt).toLocaleString("vi-VN")}</span></li>)}</ul>}
      </div>
    </section>
  );
}
