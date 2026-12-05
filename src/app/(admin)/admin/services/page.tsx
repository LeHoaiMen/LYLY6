"use client";

import { useEffect, useState } from "react";
import { formatVND } from "@/lib/format";

interface Service { id: string; name: string; unit: string; price: number; requiresDrying: boolean }

export default function AdminServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  useEffect(() => {
    Promise.all([fetch("/api/admin/services").then((response) => response.json()), fetch("/api/auth/me").then((response) => response.json())]).then(([data, auth]) => { setServices(data.services ?? []); setCanManage(["ADMIN", "MANAGER"].includes(auth.user?.role)); }).catch(() => setError("Không tải được danh sách dịch vụ."));
  }, []);

  async function toggle(service: Service) {
    setBusy(service.id); setError("");
    try {
      const response = await fetch(`/api/admin/services/${service.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requiresDrying: !service.requiresDrying }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể cập nhật dịch vụ");
      setServices((items) => items.map((item) => item.id === service.id ? data.service : item));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể cập nhật dịch vụ"); }
    finally { setBusy(null); }
  }

  return <div className="space-y-4">
    <div><h1 className="text-2xl font-bold text-slate-900">Dịch vụ &amp; Bảng giá</h1><p className="mt-1 text-sm text-slate-600">Cấu hình rõ dịch vụ nào cần sấy để tiến độ đơn hàng hiển thị đúng.</p>{!canManage && <p className="mt-1 text-xs text-slate-500">Chỉ ADMIN/MANAGER được đổi cấu hình quy trình dịch vụ.</p>}</div>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {services.length === 0 ? <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Chưa có dịch vụ đang hoạt động.</div> : <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3">Dịch vụ</th><th className="px-4 py-3">Đơn giá</th><th className="px-4 py-3">Quy trình</th><th className="px-4 py-3">Cấu hình</th></tr></thead><tbody className="divide-y divide-slate-100">{services.map((service) => <tr key={service.id}><td className="px-4 py-3 font-medium">{service.name}</td><td className="px-4 py-3">{formatVND(service.price)}/{service.unit}</td><td className="px-4 py-3">{service.requiresDrying ? "Giặt và sấy" : "Chỉ giặt"}</td><td className="px-4 py-3">{canManage && <button type="button" disabled={busy === service.id} onClick={() => toggle(service)} className="rounded-md border border-slate-300 px-3 py-2 text-xs hover:bg-slate-50 disabled:opacity-50">{busy === service.id ? "Đang lưu…" : service.requiresDrying ? "Chuyển sang chỉ giặt" : "Bật bước sấy"}</button>}</td></tr>)}</tbody></table></div>}
  </div>;
}
