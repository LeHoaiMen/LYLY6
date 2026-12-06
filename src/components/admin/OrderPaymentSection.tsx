"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { paymentStatusLabel } from "@/lib/orders/status-labels";
import { CreditCard, RotateCcw, AlertCircle } from "lucide-react";

interface TransactionRow {
  id: string;
  type: "PAYMENT" | "REFUND";
  method: "CASH" | "BANK_TRANSFER";
  amount: number;
  note: string | null;
  createdAt: string;
  createdBy: { fullName: string };
}

interface OrderPaymentSectionProps {
  orderId: string;
  disabled: boolean;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  paymentStatus: string;
  transactions: TransactionRow[];
}

export function OrderPaymentSection({
  orderId,
  disabled,
  totalAmount,
  paidAmount,
  debtAmount,
  paymentStatus,
  transactions,
}: OrderPaymentSectionProps) {
  const router = useRouter();
  const [method, setMethod] = useState<"CASH" | "BANK_TRANSFER">("CASH");
  const [amount, setAmount] = useState(debtAmount > 0 ? String(debtAmount) : "");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitLock = useRef(false);

  async function handleCollect(e: React.FormEvent) {
    e.preventDefault();
    if (disabled || submitting || submitLock.current) return;
    submitLock.current = true;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          type: "PAYMENT",
          method,
          amount: Number(amount),
          note: note || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể thu tiền");
        return;
      }
      setNote("");
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  async function handleRefund(parentTx: TransactionRow) {
    if (disabled || submitting || submitLock.current) return;
    submitLock.current = true;
    const input = window.prompt(
      `Nhập số tiền hoàn lại (tối đa ${formatVND(parentTx.amount)}):`,
      String(parentTx.amount)
    );
    if (!input) {
      submitLock.current = false;
      return;
    }
    const refundAmount = Number(input);
    if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
      submitLock.current = false;
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          type: "REFUND",
          method: parentTx.method,
          amount: refundAmount,
          parentTransactionId: parentTx.id,
          note: "Hoàn tiền giao dịch",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể hoàn tiền");
        return;
      }
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 text-base">
            Thu tiền đơn hàng
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {paymentStatusLabel(paymentStatus)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 text-sm bg-slate-50 p-3 rounded-lg">
          <div>
            <div className="text-slate-500 text-xs">Tổng tiền đơn</div>
            <div className="font-semibold text-slate-900">{formatVND(totalAmount)}</div>
          </div>
          <div>
            <div className="text-slate-500 text-xs">Đã thanh toán</div>
            <div className="font-semibold text-emerald-700">{formatVND(paidAmount)}</div>
          </div>
          <div>
            <div className="text-slate-500 text-xs">Còn nợ</div>
            <div className="font-semibold text-amber-700">{formatVND(debtAmount)}</div>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {disabled && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Đơn đã được lưu trữ. Lịch sử giao dịch vẫn được giữ lại nhưng không thể thu/hoàn tiền.
          </p>
        )}

        <form onSubmit={handleCollect} className="grid gap-3 sm:grid-cols-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Phương thức
            </label>
            <select
              value={method}
              disabled={disabled}
              onChange={(e) => setMethod(e.target.value as "CASH" | "BANK_TRANSFER")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="CASH">Tiền mặt</option>
              <option value="BANK_TRANSFER">Chuyển khoản</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Số tiền (VNĐ)
            </label>
            <input
              type="number"
              min="1"
              required
              disabled={disabled}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Nhập số tiền"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Ghi chú
            </label>
            <input
              type="text"
              disabled={disabled}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tùy chọn"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <Button
            type="submit"
            disabled={disabled || submitting}
            className="bg-sky-600 hover:bg-sky-700 text-white"
          >
            <CreditCard className="h-4 w-4 mr-1.5" />
            {submitting ? "Đang xử lý..." : "Thu tiền"}
          </Button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-semibold text-slate-900 mb-3">
          Lịch sử giao dịch tài chính
        </h3>
        {transactions.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có giao dịch thanh toán nào.</p>
        ) : (
          <div className="divide-y divide-slate-200 text-sm">
            {transactions.map((tx) => (
              <div key={tx.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span
                    className={`font-medium ${
                      tx.type === "PAYMENT" ? "text-emerald-700" : "text-red-600"
                    }`}
                  >
                    {tx.type === "PAYMENT" ? "Thu tiền" : "Hoàn tiền"} (
                    {tx.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"})
                  </span>
                  <div className="text-xs text-slate-500">
                    {tx.createdBy.fullName} ·{" "}
                    {new Date(tx.createdAt).toLocaleString("vi-VN")}
                    {tx.note ? ` · ${tx.note}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-slate-900">
                    {tx.type === "PAYMENT" ? "+" : "-"}
                    {formatVND(tx.amount)}
                  </span>
                  {tx.type === "PAYMENT" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={disabled || submitting}
                      onClick={() => handleRefund(tx)}
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1" />
                      Hoàn tiền
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
