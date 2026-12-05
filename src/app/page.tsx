import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/rbac";
import { formatVND } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { CustomerHeaderActions } from "@/components/customer/CustomerHeaderActions";
import BottomNavigation from "@/components/customer/BottomNavigation";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShopContactLinks } from "@/components/brand/ShopContactLinks";
import {
  CalendarCheck,
  PackageCheck,
  Phone,
  MapPin,
  Sparkles,
  Truck,
} from "lucide-react";

export const instant = false;

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_CONFIRMATION: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  RECEIVED: "Đã nhận đồ",
  WASHING: "Đang giặt",
  DRYING: "Đang sấy",
  FOLDING: "Đang gấp",
  READY: "Sẵn sàng",
  DELIVERING: "Đang giao",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
};

const PROCESSING_LABELS: Record<string, string> = {
  WAITING_FOR_WASH: "Chờ giặt",
  WASHING: "Đang giặt",
  WASHED: "Đã giặt",
  DRYING: "Đang sấy",
  DRIED: "Đã sấy",
  COMPLETED: "Hoàn tất xử lý",
};

export default async function HomePage() {
  const user = await getCurrentUser();

  const services = await prisma.service.findMany({
    where: { isActive: true },
    select: { id: true, name: true, unit: true, price: true },
    orderBy: { price: "asc" },
  });

  const activeOrder = user?.customerProfileId
    ? await prisma.order.findFirst({
        where: {
          customerId: user.customerProfileId,
          status: { notIn: ["COMPLETED", "CANCELLED"] },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderCode: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          items: { select: { serviceName: true }, take: 2 },
          processing: { select: { status: true } },
        },
      })
    : null;

  const isCustomer = user?.role === "CUSTOMER";
  const greetingName = isCustomer ? user?.fullName : null;
  const bookingHref = user ? "/dat-lich" : "/dang-nhap";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo href="/" imageSize={40} />
          <CustomerHeaderActions
            user={user ? { fullName: user.fullName, role: user.role } : null}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
        {/* Lời chào */}
        <section className="mb-5">
          <p className="text-sm font-medium text-sky-700">
            {greetingName ? `Chào ${greetingName},` : "Chào mừng đến với Ly Ly 6"}
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">
            Giặt sấy sạch sẽ, thơm tho mỗi ngày
          </h1>
        </section>

        {/* Khu vực nổi bật */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-br from-[#DBEAFE] via-white to-white p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-sky-700">
                <Sparkles className="h-3.5 w-3.5" /> Ly Ly 6 · Cần Thơ
              </span>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Giặt riêng từng đơn, sấy khô thơm tho. Cân đo thực tế, báo giá
                minh bạch, theo dõi đơn ngay trên điện thoại.
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Link href={bookingHref} className="w-full sm:w-auto">
                  <Button className="min-h-[48px] w-full bg-[#2563EB] text-white hover:bg-blue-700 sm:w-auto">
                    <CalendarCheck className="mr-2 h-4 w-4" /> Đặt lịch ngay
                  </Button>
                </Link>
                <Link href="/don-hang" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    className="min-h-[48px] w-full border-sky-200 bg-white text-sky-700 hover:bg-sky-50 sm:w-auto"
                  >
                    <PackageCheck className="mr-2 h-4 w-4" /> Theo dõi đơn hàng
                  </Button>
                </Link>
              </div>
            </div>
            <div className="hidden w-40 shrink-0 overflow-hidden rounded-xl bg-white p-1 shadow-sm sm:block lg:w-52">
              <Image
                src="/brand/hero-laundry.webp"
                alt="Không gian tiệm giặt sấy Ly Ly 6"
                width={520}
                height={389}
                sizes="208px"
                className="h-auto w-full rounded-lg object-cover"
              />
            </div>
          </div>
        </section>

        {/* Đơn đang xử lý */}
        {activeOrder && (
          <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Đơn hàng đang xử lý</h2>
              <span className="rounded-full bg-[#DBEAFE] px-3 py-1 text-xs font-semibold text-sky-700">
                {ORDER_STATUS_LABELS[activeOrder.status] ?? "Trạng thái đang cập nhật"}
              </span>
            </div>
            <Link
              href={`/don-hang/${activeOrder.id}`}
              className="block rounded-xl border border-slate-100 bg-slate-50 p-3 transition-colors hover:border-sky-200"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sky-700">
                  {activeOrder.orderCode}
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(activeOrder.createdAt).toLocaleDateString("vi-VN")}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {activeOrder.items.map((item) => item.serviceName).join(", ")}
              </p>
              {activeOrder.processing && (
                <p className="mt-1 text-xs text-slate-500">
                  Tiến độ:{" "}
                  {PROCESSING_LABELS[activeOrder.processing.status] ??
                    activeOrder.processing.status}
                </p>
              )}
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-slate-600">
                  {activeOrder.totalAmount > 0
                    ? formatVND(activeOrder.totalAmount)
                    : "Chờ cân đo"}
                </span>
                <span className="font-medium text-sky-700">Xem chi tiết →</span>
              </div>
            </Link>
          </section>
        )}

        {/* Dịch vụ thực tế từ database */}
        <section id="bang-gia" className="mb-5">
          <div className="mb-3 flex items-center gap-2">
            <Truck className="h-5 w-5 text-sky-600" />
            <h2 className="text-lg font-bold">Dịch vụ Ly Ly 6</h2>
          </div>
          {services.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Hiện chưa có dịch vụ nào được cấu hình. Vui lòng liên hệ cửa hàng
              để được hỗ trợ.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <h3 className="font-semibold text-slate-900">{svc.name}</h3>
                  <p className="mt-2 text-lg font-bold text-sky-700">
                    {formatVND(svc.price)}
                    <span className="ml-1 text-xs font-normal text-slate-500">
                      / {svc.unit}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Giá tính theo khối lượng/số lượng thực tế khi nhân viên cân đo.
          </p>
        </section>

        {/* Liên hệ */}
        <section
          id="lien-he"
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center gap-2">
            <Phone className="h-5 w-5 text-sky-600" />
            <h2 className="text-lg font-bold">Cần hỗ trợ?</h2>
          </div>
          <p className="mb-3 text-sm text-slate-600">
            Gọi hoặc nhắn Zalo cho cửa hàng để được tư vấn nhanh nhất.
          </p>
          <ShopContactLinks compact />
          <p className="mt-3 flex items-start gap-2 text-xs text-slate-500">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ
          </p>
        </section>
      </main>

      {isCustomer && <BottomNavigation />}
    </div>
  );
}
