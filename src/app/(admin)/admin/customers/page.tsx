"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { Search, UserPlus, History, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { ArchiveButton } from "@/components/admin/ArchiveButton";
import { CustomerEditDialog } from "@/components/admin/CustomerEditDialog";

interface OrderSummary {
  id: string;
  orderCode: string;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  createdAt: string;
  customerPhoneSuffix: string | null;
  orderType: string;
}

interface CustomerRow {
  id: string;
  phone: string | null;
  fullName: string;
  address: string | null;
  notes: string | null;
  source: string;
  sourceLabel: string;
  totalOrders: number;
  totalOrderValue: number;
  lastOrderAt: string;
  hasAccount: boolean;
  accountActive: boolean;
  accountRole: string | null;
  createdAt: string;
  deletedAt: string | null;
  orders: OrderSummary[];
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const SOURCE_FILTERS: { key: string; label: string }[] = [
  { key: "all", label: "Tất cả khách hàng" },
  { key: "online", label: "Khách đặt online" },
  { key: "walk_in", label: "Khách đến quầy" },
  { key: "both", label: "Khách cả hai nguồn" },
];

const SOURCE_BADGE_STYLE: Record<string, string> = {
  online: "bg-sky-50 text-sky-700 border border-sky-200",
  walk_in: "bg-amber-50 text-amber-700 border border-amber-200",
  both: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  none: "bg-slate-100 text-slate-500 border border-slate-200",
};

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(null);
  const [archived, setArchived] = useState(false);
  const [notice, setNotice] = useState("");

  // Form thêm khách hàng
  const [showAdd, setShowAdd] = useState(false);
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchCustomers = async (q: string, source: string, page: number) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/customers?q=${encodeURIComponent(q)}&source=${encodeURIComponent(source)}&page=${page}&pageSize=${pagination.pageSize}${archived ? "&archived=1" : ""}`
      );
      const data = await res.json();
      if (res.ok) {
        setCustomers(data.customers ?? []);
        setPagination((prev) => data.pagination ?? prev);
      } else {
        setCustomers([]);
        setNotice(data.error ?? "Không tải được danh sách khách hàng");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch(
          `/api/admin/customers?q=${encodeURIComponent(query)}&source=${encodeURIComponent(sourceFilter)}&page=1&pageSize=${pagination.pageSize}${archived ? "&archived=1" : ""}`
        );
        const data = await res.json();
        if (!cancelled) {
          if (res.ok) {
            setCustomers(data.customers ?? []);
            setPagination((prev) => data.pagination ?? prev);
          } else {
            setCustomers([]);
            setNotice(data.error ?? "Không tải được danh sách khách hàng");
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query, sourceFilter, pagination.pageSize, archived]);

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
      fetchCustomers(query, sourceFilter, 1);
    } finally {
      setSubmitting(false);
    }
  }

  function goToPage(page: number) {
    if (page < 1 || page > pagination.totalPages) return;
    fetchCustomers(query, sourceFilter, page);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý Khách hàng</h1>
          <p className="text-sm text-slate-600 mt-1">
            Tìm kiếm theo tên hoặc số điện thoại đầy đủ.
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

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Chế độ danh sách khách hàng">
        <Button
          size="sm"
          variant={archived ? "outline" : "default"}
          onClick={() => { setArchived(false); setNotice(""); setSelectedCustomer(null); }}
        >
          Khách hàng hoạt động
        </Button>
        <Button
          size="sm"
          variant={archived ? "default" : "outline"}
          onClick={() => { setArchived(true); setNotice(""); setSelectedCustomer(null); }}
        >
          Khách hàng đã lưu trữ
        </Button>
      </div>

      {/* Bộ lọc nguồn khách */}
      <div className="flex flex-wrap gap-2">
        {SOURCE_FILTERS.map((filter) => {
          const active = sourceFilter === filter.key;
          return (
            <Button
              key={filter.key}
              type="button"
              onClick={() => setSourceFilter(filter.key)}
              variant={active ? "default" : "outline"}
              className={`text-sm ${active ? "bg-sky-600 text-white" : ""}`}
            >
              {filter.label}
            </Button>
          );
        })}
      </div>

      {/* Tìm kiếm */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchCustomers(query, sourceFilter, 1);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Nhập tên hoặc SĐT đầy đủ..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <Button type="submit" variant="outline">
          Tìm kiếm
        </Button>
      </form>

      {/* Danh sách khách hàng - dạng thẻ cho mobile, bảng cho desktop */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="px-4 py-8 text-center text-slate-500">
            Đang tải dữ liệu...
          </div>
        ) : customers.length === 0 ? (
          <div className="px-4 py-8 text-center text-slate-500">
            Chưa có khách hàng nào.
          </div>
        ) : (
          <>
            {/* Mobile: thẻ khách hàng */}
            <div className="sm:hidden space-y-3 p-4">
              {customers.map((c) => (
                <div
                  key={c.id}
                  onClick={() =>
                    setSelectedCustomer(
                      selectedCustomer?.id === c.id ? null : c
                    )
                  }
                  className="cursor-pointer transition-colors hover:bg-slate-50 rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {c.fullName}
                        {c.deletedAt && (
                          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Đã lưu trữ
                          </span>
                        )}
                      </h3>
                      <p className="text-sm text-slate-600">
                        {c.phone ?? "Chưa có số điện thoại đầy đủ"}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded text-xs font-medium border ${SOURCE_BADGE_STYLE[c.source] ?? SOURCE_BADGE_STYLE.none}`}
                    >
                      {c.sourceLabel}
                    </span>
                  </div>
                  <div className="space-y-1 text-sm text-slate-600 mb-3">
                    <p>
                      {c.totalOrders} đơn ·{" "}
                      {c.totalOrderValue > 0
                        ? `Tổng giá trị đơn hàng: ${formatVND(c.totalOrderValue)}`
                        : "Chưa có đơn hàng"}
                    </p>
                    <p>
                      Đơn gần nhất:{" "}
                      {new Date(c.lastOrderAt).toLocaleDateString("vi-VN")}
                    </p>
                    {c.hasAccount && (
                      <p className="text-xs text-sky-600">
                        Có tài khoản đăng nhập (
                        {c.accountActive ? "hoạt động" : "vô hiệu hóa"})
                      </p>
                    )}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedCustomer(
                          selectedCustomer?.id === c.id ? null : c
                        );
                      }}
                    >
                      <History className="h-4 w-4 mr-1" />
                      Lịch sử
                    </Button>
                    <CustomerEditDialog
                      customer={{
                        id: c.id,
                        fullName: c.fullName,
                        phone: c.phone,
                        address: c.address,
                        notes: c.notes,
                        hasAccount: c.hasAccount,
                      }}
                      onDone={() => fetchCustomers(query, sourceFilter, pagination.page)}
                      onSuccess={setNotice}
                    />
                    <ArchiveButton
                      kind="customers"
                      id={c.id}
                      label={`khách hàng ${c.fullName}`}
                      archived={Boolean(c.deletedAt)}
                      onDone={() => fetchCustomers(query, sourceFilter, pagination.page)}
                      onSuccess={setNotice}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: bảng */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">Khách hàng</th>
                    <th className="px-4 py-3 font-medium">Số điện thoại</th>
                    <th className="px-4 py-3 font-medium">Nguồn khách</th>
                    <th className="px-4 py-3 font-medium">Số đơn</th>
                    <th className="px-4 py-3 font-medium text-right">Tổng giá trị đơn hàng</th>
                    <th className="px-4 py-3 font-medium">Đơn gần nhất</th>
                    <th className="px-4 py-3 font-medium text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {customers.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() =>
                        setSelectedCustomer(
                          selectedCustomer?.id === c.id ? null : c
                        )
                      }
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {c.fullName}
                        {c.deletedAt && (
                          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Đã lưu trữ
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.phone ?? "Chưa có SĐT đầy đủ"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded text-xs font-medium border ${SOURCE_BADGE_STYLE[c.source] ?? SOURCE_BADGE_STYLE.none}`}
                        >
                          {c.sourceLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.totalOrders}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {c.totalOrderValue > 0
                          ? formatVND(c.totalOrderValue)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {new Date(c.lastOrderAt).toLocaleDateString("vi-VN")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedCustomer(
                                selectedCustomer?.id === c.id ? null : c
                              );
                            }}
                          >
                            <History className="h-4 w-4 mr-1" />
                            Lịch sử
                          </Button>
                          <CustomerEditDialog
                            customer={{
                              id: c.id,
                              fullName: c.fullName,
                              phone: c.phone,
                              address: c.address,
                              notes: c.notes,
                              hasAccount: c.hasAccount,
                            }}
                            onDone={() => fetchCustomers(query, sourceFilter, pagination.page)}
                            onSuccess={setNotice}
                          />
                          <ArchiveButton
                            kind="customers"
                            id={c.id}
                            label={`khách hàng ${c.fullName}`}
                            archived={Boolean(c.deletedAt)}
                            onDone={() => fetchCustomers(query, sourceFilter, pagination.page)}
                            onSuccess={setNotice}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phân trang */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200">
              <div className="text-sm text-slate-600">
                Hiển thị {pagination.page} / {pagination.totalPages} trang ·
                {pagination.total} khách hàng
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagination.page === 1}
                  onClick={() => goToPage(pagination.page - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagination.page === pagination.totalPages}
                  onClick={() => goToPage(pagination.page + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Lịch sử đơn của khách đang chọn */}
      {selectedCustomer && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">
              Lịch sử đơn hàng: {selectedCustomer.fullName}
            </h3>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSelectedCustomer(null)}
            >
              Đóng
            </Button>
          </div>
          <p className="text-sm text-slate-600">
            Nguồn: {selectedCustomer.sourceLabel} · Tổng đơn:{" "}
            {selectedCustomer.totalOrders} · Tổng giá trị đơn hàng:{" "}
            {selectedCustomer.totalOrderValue > 0
              ? formatVND(selectedCustomer.totalOrderValue)
              : "—"}
          </p>
          {selectedCustomer.orders.length === 0 ? (
            <p className="text-sm text-slate-500">
              Khách hàng chưa có đơn hàng nào.
            </p>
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
                    {o.customerPhoneSuffix && (
                      <span className="ml-2 text-xs text-slate-500">
                        SĐT ***{o.customerPhoneSuffix}
                      </span>
                    )}
                    <span className="ml-3 text-xs text-slate-500">
                      {new Date(o.createdAt).toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-medium">{formatVND(o.totalAmount)}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs border ${SOURCE_BADGE_STYLE[o.orderType?.toLowerCase() ?? "none"] ?? SOURCE_BADGE_STYLE.none}`}
                    >
                      {o.orderType === "ONLINE"
                        ? "Đơn online"
                        : o.orderType === "WALK_IN"
                        ? "Đơn tại quầy"
                        : o.orderType}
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