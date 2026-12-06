"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { AlertCircle, Plus, RefreshCw } from "lucide-react";

interface ExpenseRow {
  id: string;
  amount: number;
  description: string;
  category: string;
  method: string;
  incurredAt: string;
  createdAt: string;
  createdBy: { fullName: string };
}

interface ExpenseResponse {
  expenses: ExpenseRow[];
  total: number;
  count: number;
}

function vietnamToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function vietnamMonthStart(): string {
  const today = vietnamToday();
  return `${today.slice(0, 7)}-01`;
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("vi-VN");
}

export default function AdminExpensesPage() {
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [total, setTotal] = useState(0);
  const [count, setCount] = useState(0);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const response = await fetch(`/api/admin/expenses?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không tải được danh sách chi phí");
      const payload = data as ExpenseResponse;
      setExpenses(payload.expenses ?? []);
      setTotal(payload.total ?? 0);
      setCount(payload.count ?? 0);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không tải được danh sách chi phí");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await fetchExpenses();
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchExpenses]);

  async function saveExpense() {
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, note: note.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể lưu chi phí");
      setAmount("");
      setNote("");
      setShowForm(false);
      setMessage("Đã lưu chi phí.");
      await fetchExpenses();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể lưu chi phí");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Chi phí vận hành</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ghi nhận nhanh các khoản chi của cửa hàng. Chỉ cần số tiền và ghi chú.
          </p>
        </div>
        <Button onClick={() => setShowForm((open) => !open)}>
          <Plus className="mr-1 h-4 w-4" />
          {showForm ? "Đóng form" : "Thêm chi phí"}
        </Button>
      </div>

      {showForm && (
        <section className="rounded-xl border border-sky-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-slate-900">Khoản chi mới</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-700">
              Số tiền (VNĐ) <span className="text-red-600">*</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="150000"
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
            <label className="block text-sm text-slate-700">
              Ghi chú (không bắt buộc)
              <input
                type="text"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                placeholder="Tiền điện tháng 12"
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={saveExpense} disabled={saving}>
              {saving ? "Đang lưu…" : "Lưu chi phí"}
            </Button>
            <Button variant="outline" onClick={() => setShowForm(false)} disabled={saving}>
              Hủy
            </Button>
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      {message && !error && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">Tổng chi phí trong kỳ</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{formatVND(total)}</p>
            <p className="mt-1 text-xs text-slate-500">{count} khoản chi</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const today = vietnamToday();
                setFromDate(today);
                setToDate(today);
              }}
            >
              Hôm nay
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFromDate(vietnamMonthStart());
                setToDate(vietnamToday());
              }}
            >
              Tháng này
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
            >
              Tất cả
            </Button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-slate-700">
            Từ ngày
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>
          <label className="block text-sm text-slate-700">
            Đến ngày
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-slate-900">Danh sách khoản chi</h2>
        {loading ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
            <RefreshCw className="h-4 w-4 animate-spin" /> Đang tải chi phí...
          </p>
        ) : expenses.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            Chưa có khoản chi nào trong khoảng thời gian này.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {expenses.map((expense) => (
              <li key={expense.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="break-words text-sm text-slate-700">
                    {expense.description || <span className="text-slate-400">(Không có ghi chú)</span>}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDateTime(expense.incurredAt)} · {expense.createdBy.fullName}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-slate-900">
                  {formatVND(expense.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
