"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";

interface ReportData {
  orderCount: number;
  recognizedRevenue: number;
  actualCollected: number;
  totalRefund: number;
  totalDebt: number;
  totalExpense: number;
  estimatedProfit: number;
}

export default function AdminReportsPage() {
  const [report, setReport] = useState<ReportData>({
    orderCount: 0,
    recognizedRevenue: 0,
    actualCollected: 0,
    totalRefund: 0,
    totalDebt: 0,
    totalExpense: 0,
    estimatedProfit: 0,
  });
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async (from: string, to: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("fromDate", from);
      if (to) params.set("toDate", to);

      const res = await fetch(`/api/admin/reports/summary?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.report) {
        setReport(data.report);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await fetchReport("", "");
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchReport]);

  function applyQuickPeriod(type: "today" | "month" | "year" | "all") {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");

    let f = "";
    let t = "";
    if (type === "today") {
      f = `${y}-${m}-${d}`;
      t = f;
    } else if (type === "month") {
      f = `${y}-${m}-01`;
      t = `${y}-${m}-${d}`;
    } else if (type === "year") {
      f = `${y}-01-01`;
      t = `${y}-${m}-${d}`;
    }
    setFromDate(f);
    setToDate(t);
    fetchReport(f, t);
  }

  const cards = [
    { label: "Doanh thu ghi nhận", value: formatVND(report.recognizedRevenue), sub: `${report.orderCount} đơn hàng` },
    { label: "Tiền thực thu (Dòng tiền)", value: formatVND(report.actualCollected), sub: "Đã trừ hoàn tiền" },
    { label: "Tiền hoàn lại", value: formatVND(report.totalRefund), sub: "Tổng giao dịch REFUND" },
    { label: "Công nợ còn phải thu", value: formatVND(report.totalDebt), sub: "Tổng dư nợ đơn hàng" },
    { label: "Chi phí vận hành", value: formatVND(report.totalExpense), sub: "Tổng chi trong kỳ" },
    { label: "Lợi nhuận ước tính", value: formatVND(report.estimatedProfit), sub: "Doanh thu ghi nhận - Chi phí" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Báo cáo Doanh thu &amp; Tài chính
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Tách biệt Doanh thu dịch vụ ghi nhận, Tiền thực thu, Công nợ, Chi phí và Lợi nhuận ước tính.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => applyQuickPeriod("today")}>
          Hôm nay
        </Button>
        <Button variant="outline" size="sm" onClick={() => applyQuickPeriod("month")}>
          Tháng này
        </Button>
        <Button variant="outline" size="sm" onClick={() => applyQuickPeriod("year")}>
          Năm nay
        </Button>
        <Button variant="outline" size="sm" onClick={() => applyQuickPeriod("all")}>
          Tất cả
        </Button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchReport(fromDate, toDate);
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <span className="text-slate-500 text-sm">đến</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <Button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white">
          Xem báo cáo
        </Button>
      </form>

      {loading ? (
        <div className="text-sm text-slate-500">Đang tổng hợp số liệu...</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => (
            <div
              key={c.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="text-sm font-medium text-slate-600">{c.label}</div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{c.value}</div>
              <p className="mt-1 text-xs text-slate-500">{c.sub}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
