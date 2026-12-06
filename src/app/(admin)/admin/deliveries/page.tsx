"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ReadOnlyLocationMap } from "@/components/maps/ReadOnlyLocationMapLoader";
import { normalizeCoordinates } from "@/lib/maps/location";
import { deliveryStatusLabel } from "@/lib/orders/status-labels";

interface DeliveryTaskRow {
  id: string;
  taskType: "PICKUP" | "DELIVERY";
  address: string;
  status: string;
  scheduledAt: string | null;
  completedAt: string | null;
  location: {
    fullAddress: string;
    latitude: number | string | null;
    longitude: number | string | null;
    locationNotes: string | null;
  };
  canViewOrderDetails: boolean;
  order: {
    id: string;
    orderCode: string;
    customerPhoneSuffix: string | null;
    customer: { fullName: string; phone: string | null };
  };
  shipper: { id: string; fullName: string } | null;
}

export default function AdminDeliveriesPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<DeliveryTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const [error, setError] = useState("");

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/deliveries${archived ? "?archived=1" : ""}`
      );
      const data = await res.json();
      if (res.ok) setTasks(data.tasks ?? []);
      else {
        setTasks([]);
        setError(data.error ?? "Không tải được danh sách giao nhận");
      }
    } finally {
      setLoading(false);
    }
  }, [archived]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await fetchTasks();
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchTasks]);

  async function updateStatus(taskId: string, status: string) {
    const res = await fetch("/api/admin/deliveries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, status }),
    });
    if (res.ok) fetchTasks();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quản lý Giao nhận</h1>
        <p className="text-sm text-slate-600 mt-1">
          Theo dõi nhiệm vụ lấy đồ và giao đồ tận nhà (không tự động đánh dấu đã thanh toán).
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Chế độ danh sách giao nhận">
        <Button
          size="sm"
          variant={archived ? "outline" : "default"}
          onClick={() => setArchived(false)}
        >
          Giao nhận hiện tại
        </Button>
        <Button
          size="sm"
          variant={archived ? "default" : "outline"}
          onClick={() => setArchived(true)}
        >
          Lịch sử đơn đã lưu trữ
        </Button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Mã đơn</th>
              <th className="px-4 py-3 font-medium">Khách hàng</th>
              <th className="px-4 py-3 font-medium">Loại</th>
              <th className="px-4 py-3 font-medium">Địa chỉ</th>
              <th className="px-4 py-3 font-medium">Trạng thái</th>
              <th className="px-4 py-3 font-medium text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : tasks.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Chưa có nhiệm vụ giao nhận nào.
                </td>
              </tr>
            ) : (
              tasks.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => {
                    if (t.canViewOrderDetails) router.push(`/admin/orders/${t.order.id}`);
                  }}
                  className={`transition-colors hover:bg-slate-100 ${t.canViewOrderDetails ? "cursor-pointer" : ""}`}
                >
                  <td className="px-4 py-3 font-medium">
                    {t.canViewOrderDetails ? (
                      <Link href={`/admin/orders/${t.order.id}`} onClick={(event) => event.stopPropagation()} className="text-sky-600 hover:underline">
                        {t.order.orderCode}
                      </Link>
                    ) : (
                      <span>{t.order.orderCode}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {t.order.customer.fullName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {t.order.customer.phone ?? (t.order.customerPhoneSuffix ? `Khách tại quầy · ***${t.order.customerPhoneSuffix}` : "Khách vãng lai")}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {t.taskType === "PICKUP" ? "Lấy tận nhà" : "Giao tận nhà"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div>{t.location.fullAddress || t.address}</div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedTaskId(selectedTaskId === t.id ? null : t.id);
                      }}
                      aria-expanded={selectedTaskId === t.id}
                      className="mt-1 text-xs font-medium text-sky-700 hover:underline"
                    >
                      {selectedTaskId === t.id ? "Ẩn bản đồ" : "Xem bản đồ vị trí"}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium">
                      {deliveryStatusLabel(t.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {t.status !== "COMPLETED" && (
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={(event) => {
                          event.stopPropagation();
                          updateStatus(t.id, "COMPLETED");
                        }}
                      >
                        Hoàn thành
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {(() => {
        const task = tasks.find((item) => item.id === selectedTaskId);
        if (!task) return null;
        const coordinates = normalizeCoordinates(task.location.latitude, task.location.longitude);
        const mapQuery = coordinates
          ? `${coordinates.latitude},${coordinates.longitude}`
          : task.location.fullAddress || task.address;
        const label = task.taskType === "PICKUP" ? "Vị trí lấy đồ" : "Vị trí giao đồ";

        return (
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-slate-900">{label} · {task.order.orderCode}</h2>
                <p className="mt-1 text-sm text-slate-600">{task.location.fullAddress || task.address}</p>
              </div>
              <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800">
                {task.taskType === "PICKUP" ? "Lấy đồ" : "Giao đồ"}
              </span>
            </div>
            <ReadOnlyLocationMap
              latitude={coordinates?.latitude ?? null}
              longitude={coordinates?.longitude ?? null}
              label={label.toLowerCase()}
            />
            <div className="mt-4 space-y-2 text-sm">
              <p><span className="font-medium text-slate-700">Tọa độ:</span> {coordinates ? `${coordinates.latitude}, ${coordinates.longitude}` : "Chưa có tọa độ"}</p>
              {task.location.locationNotes && (
                <p><span className="font-medium text-slate-700">Ghi chú vị trí:</span> {task.location.locationNotes}</p>
              )}
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-10 items-center rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white hover:bg-sky-800"
            >
              Mở vị trí trên Google Maps
            </a>
          </section>
        );
      })()}
    </div>
  );
}
