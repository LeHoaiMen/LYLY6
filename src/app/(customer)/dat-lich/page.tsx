"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/BrandLogo";
import BottomNavigation from "@/components/customer/BottomNavigation";
import { formatVND } from "@/lib/format";
import type { SelectedAddressValue } from "@/components/customer/OsmMapPicker";
import {
  CalendarCheck,
  Check,
  Store,
  Truck,
  AlertCircle,
  MapPin,
  User,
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

interface CustomerInfo {
  fullName: string;
  phone: string | null;
}

const EMPTY_ADDRESS: SelectedAddressValue = {
  fullAddress: "",
  latitude: null,
  longitude: null,
  locationNotes: "",
  source: "MANUAL",
  gpsAccuracyMeters: null,
};

function hasCoordinates(address: SelectedAddressValue) {
  return address.latitude !== null && address.longitude !== null;
}

export default function BookingPage() {
  const router = useRouter();
  const submitLock = useRef(false);
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [deliveryType, setDeliveryType] = useState<"DROP_OFF" | "PICKUP_DELIVERY">(
    "DROP_OFF"
  );
  const [pickupAddr, setPickupAddr] = useState<SelectedAddressValue>(EMPTY_ADDRESS);
  const [sameAsPickup, setSameAsPickup] = useState(true);
  const [deliveryAddr, setDeliveryAddr] = useState<SelectedAddressValue>(EMPTY_ADDRESS);
  const [confirmedPickup, setConfirmedPickup] = useState(false);
  const [confirmedDelivery, setConfirmedDelivery] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setCustomer({
            fullName: d.user.fullName,
            phone: d.user.phone ?? null,
          });
        }
      })
      .catch(() => {});
  }, []);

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
      .catch(() => {
        setError("Không tải được danh sách dịch vụ. Vui lòng thử lại.");
      });
  }, []);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function changeDeliveryType(type: "DROP_OFF" | "PICKUP_DELIVERY") {
    setDeliveryType(type);
    setConfirmedPickup(false);
    setConfirmedDelivery(false);
    setError(null);
  }

  function handlePickupChange(val: SelectedAddressValue) {
    setPickupAddr(val);
    setConfirmedPickup(false);
    if (sameAsPickup) {
      setDeliveryAddr(val);
      setConfirmedDelivery(false);
    }
  }

  function handleDeliveryChange(val: SelectedAddressValue) {
    setDeliveryAddr(val);
    setConfirmedDelivery(false);
  }

  function confirmPickup() {
    setConfirmedPickup(true);
    if (sameAsPickup) setConfirmedDelivery(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLock.current) return;
    setError(null);
    setSuccess(null);

    if (selectedServiceIds.length === 0) {
      setError("Vui lòng chọn ít nhất 1 dịch vụ.");
      return;
    }

    if (deliveryType === "PICKUP_DELIVERY") {
      if (!pickupAddr.fullAddress.trim()) {
        setError("Vui lòng nhập hoặc chọn địa chỉ lấy đồ.");
        return;
      }
      if (!hasCoordinates(pickupAddr)) {
        setError("Vui lòng chạm bản đồ để ghim đúng vị trí lấy đồ.");
        return;
      }
      if (!confirmedPickup) {
        setError("Vui lòng bấm Xác nhận vị trí lấy đồ trên bản đồ.");
        return;
      }
      if (!sameAsPickup) {
        if (!deliveryAddr.fullAddress.trim()) {
          setError("Vui lòng nhập hoặc chọn địa chỉ giao đồ.");
          return;
        }
        if (!hasCoordinates(deliveryAddr)) {
          setError("Vui lòng chạm bản đồ để ghim đúng vị trí giao đồ.");
          return;
        }
        if (!confirmedDelivery) {
          setError("Vui lòng bấm Xác nhận vị trí giao đồ trên bản đồ.");
          return;
        }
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
        setError(data.error ?? "Không thể đặt lịch. Vui lòng thử lại.");
        return;
      }

      setSuccess("Đặt lịch thành công! Đang chuyển đến trang đơn hàng...");
      await new Promise((resolve) => setTimeout(resolve, 400));
      router.push("/don-hang");
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const selectedServices = services.filter((s) => selectedServiceIds.includes(s.id));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo href="/" imageSize={40} />
          <h1 className="min-w-0 truncate text-base font-bold sm:text-lg">
            Đặt lịch giặt sấy
          </h1>
          <Link
            href="/don-hang"
            className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50"
          >
            Đơn hàng
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-10 pt-5 sm:px-6 sm:pt-6">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
          >
            <Check className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Thông tin khách hàng */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <User className="h-5 w-5 text-sky-600" />
              <h2 className="text-base font-semibold">Thông tin khách hàng</h2>
            </div>
            {customer ? (
              <div className="space-y-1 text-sm">
                <p>
                  <span className="text-slate-500">Họ tên:</span>{" "}
                  <span className="font-medium">{customer.fullName}</span>
                </p>
                <p>
                  <span className="text-slate-500">Số điện thoại:</span>{" "}
                  <span className="font-medium">
                    {customer.phone ?? "Chưa cập nhật"}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  Thông tin được lấy từ tài khoản của bạn, không cần nhập lại.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                Vui lòng{" "}
                <Link href="/dang-nhap" className="font-medium text-sky-700 underline">
                  đăng nhập
                </Link>{" "}
                để đặt lịch.
              </p>
            )}
          </section>

          {/* Chọn dịch vụ */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="mb-3 text-base font-semibold">
              1. Chọn dịch vụ (có thể chọn nhiều)
            </h2>
            {services.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                Hiện chưa có dịch vụ nào. Vui lòng liên hệ cửa hàng.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {services.map((svc) => {
                  const selected = selectedServiceIds.includes(svc.id);
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id)}
                      aria-pressed={selected}
                      className={`min-h-[56px] rounded-xl border p-4 text-left transition-colors ${
                        selected
                          ? "border-[#2563EB] bg-blue-50 ring-1 ring-[#2563EB]"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold">{svc.name}</div>
                          <div className="mt-1 text-sm font-bold text-[#2563EB]">
                            {formatVND(svc.price)} / {svc.unit}
                          </div>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            selected
                              ? "border-[#2563EB] bg-[#2563EB] text-white"
                              : "border-slate-300"
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Không cần ước lượng cân nặng. Nhân viên sẽ cân đo thực tế và báo giá.
            </p>
          </section>

          {/* Hình thức giao nhận */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="mb-3 text-base font-semibold">2. Chọn hình thức</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => changeDeliveryType("DROP_OFF")}
                aria-pressed={deliveryType === "DROP_OFF"}
                className={`min-h-[64px] rounded-xl border p-4 text-left transition-colors ${
                  deliveryType === "DROP_OFF"
                    ? "border-[#2563EB] bg-blue-50 ring-1 ring-[#2563EB]"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <Store className="mb-2 h-5 w-5 text-[#2563EB]" />
                <div className="font-semibold">Mang đồ đến cửa hàng</div>
                <p className="mt-1 text-xs text-slate-600">
                  Tự mang đồ đến Ly Ly 6 và nhận lại khi giặt xong.
                </p>
              </button>
              <button
                type="button"
                disabled
                aria-pressed={deliveryType === "PICKUP_DELIVERY"}
                title="Tính năng này tạm thời không khả dụng"
                className="min-h-[64px] cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 p-4 text-left opacity-70"
              >
                <Truck className="mb-2 h-5 w-5 text-slate-400" />
                <div className="font-semibold text-slate-500">
                  Nhận và giao tận nhà
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Tạm thời chưa hỗ trợ. Vui lòng mang đồ đến cửa hàng hoặc liên hệ cửa hàng.
                </p>
              </button>
            </div>
          </section>

          {/* Địa chỉ cần ghim và xác nhận */}
          {deliveryType === "PICKUP_DELIVERY" && (
            <section className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <OsmMapPicker
                  title="Vị trí lấy đồ"
                  value={pickupAddr}
                  onChange={handlePickupChange}
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-600">
                    {confirmedPickup
                      ? "Đã xác nhận vị trí lấy đồ."
                      : "Chạm bản đồ để ghim, sau đó bấm Xác nhận vị trí."}
                  </p>
                  <div className="flex gap-2">
                    {confirmedPickup && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setConfirmedPickup(false);
                          setConfirmedDelivery(false);
                        }}
                      >
                        Chọn lại vị trí
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      disabled={!hasCoordinates(pickupAddr)}
                      onClick={confirmPickup}
                      className="min-h-[44px] bg-[#2563EB] text-white"
                    >
                      {confirmedPickup ? (
                        <>
                          <Check className="mr-1 h-4 w-4" /> Đã xác nhận
                        </>
                      ) : (
                        <>
                          <MapPin className="mr-1 h-4 w-4" /> Xác nhận vị trí
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              <label className="flex min-h-[48px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <input
                  type="checkbox"
                  checked={sameAsPickup}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSameAsPickup(checked);
                    if (checked) setDeliveryAddr(pickupAddr);
                    setConfirmedDelivery(false);
                    if (checked) setConfirmedPickup(false);
                  }}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span className="text-sm font-medium">
                  Giao đồ cùng vị trí lấy đồ
                </span>
              </label>

              {!sameAsPickup && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <OsmMapPicker
                    title="Vị trí giao đồ"
                    value={deliveryAddr}
                    onChange={handleDeliveryChange}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-slate-600">
                      {confirmedDelivery
                        ? "Đã xác nhận vị trí giao đồ."
                        : "Chạm bản đồ để ghim, sau đó bấm Xác nhận vị trí."}
                    </p>
                    <div className="flex gap-2">
                      {confirmedDelivery && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmedDelivery(false)}
                        >
                          Chọn lại vị trí
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        disabled={!hasCoordinates(deliveryAddr)}
                        onClick={() => setConfirmedDelivery(true)}
                        className="min-h-[44px] bg-[#2563EB] text-white"
                      >
                        {confirmedDelivery ? (
                          <>
                            <Check className="mr-1 h-4 w-4" /> Đã xác nhận
                          </>
                        ) : (
                          <>
                            <MapPin className="mr-1 h-4 w-4" /> Xác nhận vị trí
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Ghi chú */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <label htmlFor="notes" className="mb-2 block text-base font-semibold">
              Ghi chú cho cửa hàng (tùy chọn)
            </label>
            <input
              id="notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ví dụ: đồ dễ ra màu, không dùng nước xả..."
              className="min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </section>

          {/* Tóm tắt trước khi gửi */}
          <section className="rounded-2xl border border-sky-200 bg-[#DBEAFE]/60 p-4 sm:p-5">
            <h2 className="mb-3 text-base font-bold">Tóm tắt đơn hàng</h2>
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-slate-600">Dịch vụ:</span>{" "}
                {selectedServices.length > 0
                  ? selectedServices.map((s) => s.name).join(", ")
                  : "Chưa chọn"}
              </p>
              <p>
                <span className="text-slate-600">Hình thức:</span>{" "}
                {deliveryType === "DROP_OFF"
                  ? "Mang đồ đến cửa hàng"
                  : "Nhận và giao tận nhà"}
              </p>
              {deliveryType === "PICKUP_DELIVERY" && (
                <>
                  <p>
                    <span className="text-slate-600">Lấy đồ:</span>{" "}
                    {confirmedPickup ? pickupAddr.fullAddress || "Đã ghim" : "Chưa xác nhận"}
                  </p>
                  <p>
                    <span className="text-slate-600">Giao đồ:</span>{" "}
                    {sameAsPickup
                      ? confirmedDelivery
                        ? "Cùng vị trí lấy đồ"
                        : "Chưa xác nhận"
                      : confirmedDelivery
                      ? deliveryAddr.fullAddress || "Đã ghim"
                      : "Chưa xác nhận"}
                  </p>
                </>
              )}
              {notes.trim() && (
                <p>
                  <span className="text-slate-600">Ghi chú:</span> {notes.trim()}
                </p>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-600">
              Giá chính thức được nhân viên cân đo và báo khi nhận đồ.
            </p>
          </section>

          <Button
            type="submit"
            disabled={
              submitting ||
              selectedServiceIds.length === 0 ||
              (deliveryType === "PICKUP_DELIVERY" &&
                (!confirmedPickup || (!sameAsPickup && !confirmedDelivery)))
            }
            className="min-h-[52px] w-full bg-[#2563EB] text-base text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <CalendarCheck className="mr-2 h-4 w-4" />
            {submitting ? "Đang gửi yêu cầu..." : "Xác nhận đặt lịch"}
          </Button>
        </form>
      </main>

      <BottomNavigation />
    </div>
  );
}
