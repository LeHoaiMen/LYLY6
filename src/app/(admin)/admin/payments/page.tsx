"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { Search } from "lucide-react";

interface PaymentRow {
  id: string;
  type: "PAYMENT" | "REFUND";
  method: "CASH" | "BANK_TRANSFER";
  amount: number;
  note: string | null;
  createdAt: string;
  order: {
    id: string;
    orderCode: string;
    deletedAt: string | null;
    customerPhoneSuffix: string | null;
    customer: { fullName: string; phone: string | null };
  };
  createdBy: { fullName: string };
}

export default function AdminPaymentsPage() {
  const router = useRouter();
  const [transactions, setTransactions] = useState<PaymentRow[]>([]);
  const [summary, setSummary] = useState({ totalIn: 0, totalRefund: 0, netCollected: 0 });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [method, setMethod] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (method !== "ALL") params.set("method", method);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const res = await fetch(`/api/admin/payments?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setTransactions(data.transactions ?? []);
        setSummary(data.summary ?? { totalIn: 0, totalRefund: 0, netCollected: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, [q, method, fromDate, toDate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await fetchPayments();
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchPayments]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quản lý Thanh toán</h1>
        <p className="text-sm text-slate-600 mt-1">
          Theo dõi lịch sử thu tiền, hoàn tiền theo Tiền mặt và Chuyển khoản (Bất biến).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Tổng thu trong kỳ</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">
            {formatVND(summary.totalIn)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Tiền thực thu</div>
          <div className="text-xl font-bold text-sky-700 mt-1">
            {formatVND(summary.netCollected)}
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchPayments();
        }}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Mã đơn, tên khách hoặc 3 số cuối..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">Tất cả phương thức</option>
          <option value="CASH">Tiền mặt</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <div className="flex min-w-0 gap-2">
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <Button type="submit" variant="outline" className="shrink-0">
            Lọc
          </Button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Mã đơn</th>
              <th className="px-4 py-3 font-medium">Khách hàng</th>
              <th className="px-4 py-3 font-medium">Loại</th>
              <th className="px-4 py-3 font-medium">Phương thức</th>
              <th className="px-4 py-3 font-medium">Số tiền</th>
              <th className="px-4 py-3 font-medium">Nhân viên</th>
              <th className="px-4 py-3 font-medium">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : transactions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Chưa có giao dịch thanh toán nào.
                </td>
              </tr>
            ) : (
              transactions.map((tx) => (
                <tr
                  key={tx.id}
                  onClick={() => router.push(`/admin/orders/${tx.order.id}`)}
                  className="cursor-pointer transition-colors hover:bg-slate-100"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link
                      href={`/admin/orders/${tx.order.id}`}
                      onClick={(event) => event.stopPropagation()}
                      className="text-sky-600 hover:underline"
                    >
                      {tx.order.orderCode}
                    </Link>
                    {tx.order.deletedAt && (
                      <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                        Đã lưu trữ
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {tx.order.customer.fullName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {tx.order.customer.phone ?? (tx.order.customerPhoneSuffix ? `Khách tại quầy · ***${tx.order.customerPhoneSuffix}` : "Khách vãng lai")}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        tx.type === "PAYMENT"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {tx.type === "PAYMENT" ? "Thu tiền" : "Hoàn tiền"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {tx.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {tx.type === "PAYMENT" ? "+" : "-"}
                    {formatVND(tx.amount)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{tx.createdBy.fullName}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {new Date(tx.createdAt).toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
