"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { Search, UserPlus, History, AlertCircle } from "lucide-react";

interface OrderSummary {
  id: string;
  orderCode: string;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  createdAt: string;
  customerPhoneSuffix: string | null;
}

interface CustomerRow {
  id: string;
  phone: string | null;
  fullName: string;
  address: string | null;
  notes: string | null;
  _count: { orders: number };
  orders: OrderSummary[];
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(null);

  // Form thêm khách hàng
  const [showAdd, setShowAdd] = useState(false);
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchCustomers = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (res.ok) {
        setCustomers(data.customers ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers("");
  }, [fetchCustomers]);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, fullName, address }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Không thể thêm khách hàng");
        return;
      }
      setPhone("");
      setFullName("");
      setAddress("");
      setShowAdd(false);
      fetchCustomers(query);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý Khách hàng</h1>
          <p className="text-sm text-slate-600 mt-1">
            Tìm kiếm theo tên, số điện thoại đầy đủ hoặc 3 số cuối.
          </p>
        </div>
        <Button
          onClick={() => setShowAdd(!showAdd)}
          className="bg-sky-600 hover:bg-sky-700 text-white"
        >
          <UserPlus className="h-4 w-4 mr-2" />
          Thêm khách hàng
        </Button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddCustomer}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Thêm khách hàng mới</h2>
          {formError && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <input
              type="tel"
              required
              placeholder="Số điện thoại *"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Họ và tên *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Địa chỉ (tùy chọn)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={submitting} className="bg-sky-600 text-white">
              {submitting ? "Đang lưu..." : "Lưu khách hàng"}
            </Button>
          </div>
        </form>
      )}

      {/* Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchCustomers(query);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Nhập tên, SĐT hoặc 3 số cuối..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <Button type="submit" variant="outline">
          Tìm kiếm
        </Button>
      </form>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Khách hàng</th>
              <th className="px-4 py-3 font-medium">Số điện thoại</th>
              <th className="px-4 py-3 font-medium">Địa chỉ</th>
              <th className="px-4 py-3 font-medium">Số đơn</th>
              <th className="px-4 py-3 font-medium text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Chưa có khách hàng nào.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr
                  key={c.id}
                  onClick={() =>
                    setSelectedCustomer(selectedCustomer?.id === c.id ? null : c)
                  }
                  className="cursor-pointer transition-colors hover:bg-slate-100"
                >
                  <td className="px-4 py-3 font-medium text-slate-900">{c.fullName}</td>
                  <td className="px-4 py-3 text-slate-700">{c.phone ?? "Khách tại quầy · không lưu SĐT đầy đủ"}</td>
                  <td className="px-4 py-3 text-slate-600">{c.address ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-700">{c._count.orders}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedCustomer(selectedCustomer?.id === c.id ? null : c);
                      }}
                    >
                      <History className="h-4 w-4 mr-1" />
                      Lịch sử đơn
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Lịch sử đơn của khách đang chọn */}
      {selectedCustomer && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="font-semibold text-slate-900">
            Lịch sử đơn hàng: {selectedCustomer.fullName} ({selectedCustomer.phone ?? "khách tại quầy"})
          </h3>
          {selectedCustomer.orders.length === 0 ? (
            <p className="text-sm text-slate-500">Khách hàng chưa có đơn hàng nào.</p>
          ) : (
            <div className="divide-y divide-slate-200 text-sm">
              {selectedCustomer.orders.map((o) => (
                <div key={o.id} className="py-2 flex items-center justify-between">
                  <div>
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-medium text-sky-600 hover:underline"
                    >
                      {o.orderCode}
                    </Link>
                    {o.customerPhoneSuffix && <span className="ml-2 text-xs text-slate-500">SĐT ***{o.customerPhoneSuffix}</span>}
                    <span className="ml-3 text-xs text-slate-500">
                      {new Date(o.createdAt).toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-medium">{formatVND(o.totalAmount)}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs">
                      {o.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
