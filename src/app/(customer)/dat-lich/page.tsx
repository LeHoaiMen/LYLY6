"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BackLink } from "@/components/ui/back-link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShopContactLinks } from "@/components/brand/ShopContactLinks";
import { formatVND } from "@/lib/format";
import type { SelectedAddressValue } from "@/components/customer/OsmMapPicker";
import {
  CalendarCheck,
  Check,
  Store,
  Truck,
  AlertCircle,
} from "lucide-react";

const OsmMapPicker = dynamic(
  () =>
    import("@/components/customer/OsmMapPicker").then(
      (mod) => mod.OsmMapPicker
    ),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-xl border border-slate-200 bg-slate-100 p-6 text-center text-sm text-slate-500">
        Đang tải bản đồ tương tác...
      </div>
    ),
  }
);

interface ServiceOption {
  id: string;
  name: string;
  unit: string;
  price: number;
}

const EMPTY_ADDRESS: SelectedAddressValue = {
  fullAddress: "",
  latitude: null,
  longitude: null,
  locationNotes: "",
  source: "MANUAL",
  gpsAccuracyMeters: null,
};

export default function BookingPage() {
  const router = useRouter();
  const submitLock = useRef(false);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [deliveryType, setDeliveryType] = useState<"DROP_OFF" | "PICKUP_DELIVERY">(
    "DROP_OFF"
  );
  const [pickupAddr, setPickupAddr] = useState<SelectedAddressValue>(EMPTY_ADDRESS);
  const [sameAsPickup, setSameAsPickup] = useState(true);
  const [deliveryAddr, setDeliveryAddr] = useState<SelectedAddressValue>(EMPTY_ADDRESS);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/public/services")
      .then((r) => r.json())
      .then((d) => {
        const list: ServiceOption[] = d.services ?? [];
        setServices(list);
        if (list.length > 0) {
          setSelectedServiceIds([list[0].id]);
        }
      })
      .catch(() => {});
  }, []);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handlePickupChange(val: SelectedAddressValue) {
    setPickupAddr(val);
    if (sameAsPickup) {
      setDeliveryAddr(val);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLock.current) return;
    setError(null);

    if (selectedServiceIds.length === 0) {
      setError("Vui lòng chọn ít nhất 1 dịch vụ.");
      return;
    }

    if (deliveryType === "PICKUP_DELIVERY") {
      if (!pickupAddr.fullAddress.trim()) {
        setError("Vui lòng nhập hoặc chọn địa chỉ lấy hàng.");
        return;
      }
      if (pickupAddr.latitude === null || pickupAddr.longitude === null) {
        setError("Vui lòng chọn vị trí lấy hàng trên bản đồ.");
        return;
      }
      if (!sameAsPickup && !deliveryAddr.fullAddress.trim()) {
        setError("Vui lòng nhập hoặc chọn địa chỉ giao hàng.");
        return;
      }
      if (!sameAsPickup && (deliveryAddr.latitude === null || deliveryAddr.longitude === null)) {
        setError("Vui lòng chọn vị trí giao hàng trên bản đồ.");
        return;
      }
    }

    const formattedNotes = [
      notes.trim(),
      deliveryType === "PICKUP_DELIVERY" && pickupAddr.locationNotes
        ? `Ghi chú lấy hàng: ${pickupAddr.locationNotes}`
        : "",
      deliveryType === "PICKUP_DELIVERY" && !sameAsPickup && deliveryAddr.fullAddress
        ? `Địa chỉ giao riêng: ${deliveryAddr.fullAddress}${
            deliveryAddr.locationNotes ? ` (${deliveryAddr.locationNotes})` : ""
          }`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

    submitLock.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/customer/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryType,
          pickupAddress:
            deliveryType === "PICKUP_DELIVERY" ? pickupAddr.fullAddress : undefined,
          pickupLocation:
            deliveryType === "PICKUP_DELIVERY"
              ? {
                  fullAddress: pickupAddr.fullAddress,
                  latitude: pickupAddr.latitude,
                  longitude: pickupAddr.longitude,
                  locationNotes: pickupAddr.locationNotes,
                  source: pickupAddr.source,
                  gpsAccuracyMeters: pickupAddr.gpsAccuracyMeters ?? null,
                }
              : undefined,
          deliveryLocation:
            deliveryType === "PICKUP_DELIVERY"
              ? {
                  fullAddress: deliveryAddr.fullAddress,
                  latitude: deliveryAddr.latitude,
                  longitude: deliveryAddr.longitude,
                  locationNotes: deliveryAddr.locationNotes,
                  source: deliveryAddr.source,
                  gpsAccuracyMeters: deliveryAddr.gpsAccuracyMeters ?? null,
                }
              : undefined,
          notes: formattedNotes || undefined,
          serviceIds: selectedServiceIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể đặt lịch");
        return;
      }

      router.push("/don-hang");
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 sm:py-10 px-3 sm:px-6 overflow-x-hidden">
      <div className="mx-auto max-w-5xl space-y-6">
        <BrandLogo href="/" imageSize={42} />
        <ShopContactLinks compact />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <BackLink href="/">Trang chủ Ly Ly 6</BackLink>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Đặt lịch giặt sấy trực tuyến
            </h1>
          </div>
          <Link href="/don-hang">
            <Button variant="outline" size="sm" className="min-h-[44px]">
              Đơn hàng của tôi
            </Button>
          </Link>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-6 shadow-xs"
        >
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Chọn dịch vụ bằng Selectable Cards */}
          <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              1. Chọn dịch vụ (có thể chọn nhiều dịch vụ) *
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((svc) => {
                const selected = selectedServiceIds.includes(svc.id);
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => toggleService(svc.id)}
                    className={`relative rounded-xl border p-4 text-left transition-all min-h-[44px] ${
                      selected
                        ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">{svc.name}</div>
                        <div className="mt-1 text-sm font-bold text-sky-600">
                          {formatVND(svc.price)} / {svc.unit}
                        </div>
                      </div>
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-full border shrink-0 ${
                          selected
                            ? "border-sky-600 bg-sky-600 text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">
              Bạn không cần ước lượng cân nặng. Nhân viên sẽ cân đo thực tế và báo giá chính xác khi nhận đồ.
            </p>
          </div>

          {/* 2. Chọn hình thức giao nhận */}
          <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              2. Chọn hình thức giao nhận *
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setDeliveryType("DROP_OFF")}
                className={`rounded-xl border p-4 text-left transition-all min-h-[44px] ${
                  deliveryType === "DROP_OFF"
                    ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <Store className="h-5 w-5 text-sky-600 mb-2" />
                <div className="font-semibold text-slate-900">
                  Tự mang đồ đến cửa hàng
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Bạn tự mang đồ đến Ly Ly 6 và đến lấy khi giặt xong.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryType("PICKUP_DELIVERY")}
                className={`rounded-xl border p-4 text-left transition-all min-h-[44px] ${
                  deliveryType === "PICKUP_DELIVERY"
                    ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <Truck className="h-5 w-5 text-sky-600 mb-2" />
                <div className="font-semibold text-slate-900">
                  Giao nhận tận nhà
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Cửa hàng sẽ chủ động gọi điện xác nhận và đến lấy/giao tận nhà.
                </p>
              </button>
            </div>
          </div>

          {/* 3. Bản đồ chọn Địa chỉ lấy hàng & Địa chỉ giao hàng */}
          {deliveryType === "PICKUP_DELIVERY" && (
            <div className="space-y-5">
              <OsmMapPicker
                title="Địa chỉ lấy hàng (PICKUP)"
                value={pickupAddr}
                onChange={handlePickupChange}
              />

              <label className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={sameAsPickup}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSameAsPickup(checked);
                    if (checked) setDeliveryAddr(pickupAddr);
                  }}
                  className="h-4 w-4 accent-sky-600"
                />
                <span className="text-sm font-medium text-slate-800">
                  Địa chỉ giao hàng giống địa chỉ lấy hàng
                </span>
              </label>

              {!sameAsPickup && (
                <OsmMapPicker
                  title="Địa chỉ giao hàng (DELIVERY)"
                  value={deliveryAddr}
                  onChange={setDeliveryAddr}
                />
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Ghi chú cho cửa hàng
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ví dụ: Đồ dễ ra màu, không dùng nước xả..."
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <Button
            type="submit"
            disabled={submitting || selectedServiceIds.length === 0}
            className="w-full min-h-[48px] bg-sky-600 hover:bg-sky-700 text-white text-base"
          >
            <CalendarCheck className="h-4 w-4 mr-2" />
            {submitting ? "Đang gửi yêu cầu..." : "Xác nhận đặt lịch"}
          </Button>
        </form>
      </div>
    </div>
  );
}
