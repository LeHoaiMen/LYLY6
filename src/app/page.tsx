import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/rbac";
import { formatVND } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { CustomerHeaderActions } from "@/components/customer/CustomerHeaderActions";
import Image from "next/image";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShopContactLinks } from "@/components/brand/ShopContactLinks";
import { STORE_PHONE, STORE_PHONE_HREF, STORE_ZALO_HREF } from "@/lib/store-contact";
import { Sparkles, Truck, ShieldCheck, Clock, MapPin } from "lucide-react";

export const instant = false;

export default async function HomePage() {
  const [user, services] = await Promise.all([
    getCurrentUser(),
    prisma.service.findMany({
      where: { isActive: true },
      select: { id: true, name: true, unit: true, price: true },
      orderBy: { price: "asc" },
    }),
  ]);

  const bookingHref = user ? "/dat-lich" : "/dang-nhap";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo href="/" imageSize={42} />
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#bang-gia" className="hover:text-sky-600 transition-colors">
              Bảng giá
            </a>
            <Link href="/don-hang" className="hover:text-sky-600 transition-colors">
              Theo dõi đơn
            </Link>
            <a href="#lien-he" className="hover:text-sky-600 transition-colors">
              Liên hệ
            </a>
          </nav>
          <div className="hidden xl:flex items-center gap-3 text-xs font-medium">
            <a href={STORE_PHONE_HREF} className="text-slate-700 hover:text-sky-700">{STORE_PHONE}</a>
            <a href={STORE_ZALO_HREF} target="_blank" rel="noopener noreferrer" className="text-sky-700 hover:underline">Zalo</a>
          </div>
          <CustomerHeaderActions
            user={user ? { fullName: user.fullName, role: user.role } : null}
          />
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative isolate w-full overflow-hidden bg-[radial-gradient(ellipse_at_12%_10%,rgba(186,230,253,0.42),transparent_42%),linear-gradient(180deg,#f8fcff_0%,#fff_100%)]" style={{ width: "100vw", maxWidth: "100vw" }}>
          <div className="mx-auto grid min-w-0 w-full max-w-6xl grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)] lg:gap-12 lg:py-16" style={{ width: "min(72rem, calc(100vw - 2rem))" }}>
            <div className="relative min-w-0 rounded-[2rem] border border-white bg-white p-2 shadow-[0_28px_80px_-42px_rgba(15,64,110,0.42)] ring-1 ring-sky-100">
              <Image
                src="/brand/hero-laundry.webp"
                alt="Không gian tiệm giặt sấy Ly Ly 6 với đội ngũ thân thiện"
                width={1200}
                height={896}
                quality={92}
                sizes="(max-width: 1023px) 100vw, 58vw"
                className="h-auto w-full max-w-full rounded-[1.55rem] object-contain"
                priority
              />
            </div>
            <div className="min-w-0 py-2 lg:py-8">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 ring-1 ring-inset ring-sky-100">
                <Sparkles className="h-3.5 w-3.5" /> Giặt sấy sạch sẽ – Tiện lợi mỗi ngày
              </div>
              <h1 className="max-w-xl text-4xl font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl xl:text-[3.5rem]">
                Chăm sóc quần áo <span className="text-sky-700">chu đáo</span>, nhẹ nhàng mỗi ngày
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
                Quy trình giặt riêng biệt, sấy khô thơm tho và theo dõi trạng thái đơn hàng trực tuyến minh bạch.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href={bookingHref} className="w-full sm:w-auto">
                  <Button size="lg" className="w-full bg-sky-700 text-white shadow-sm hover:bg-sky-800 sm:w-auto">Đặt lịch giặt sấy</Button>
                </Link>
                <Link href="/don-hang" className="w-full sm:w-auto">
                  <Button size="lg" variant="outline" className="w-full border-slate-300 bg-white text-slate-800 hover:bg-slate-50 sm:w-auto">Tra cứu đơn hàng</Button>
                </Link>
              </div>
              <div className="mt-8 flex items-center gap-3 border-t border-slate-200 pt-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-600"><Sparkles className="h-4 w-4" /></div>
                <p className="text-sm font-medium text-slate-600">Sạch sẽ, thơm tho, sẵn sàng cho ngày mới</p>
              </div>
            </div>
          </div>
        </section>

        {/* Bảng giá động từ Neon PostgreSQL (chỉ hiển thị dịch vụ isActive = true) */}
        <section id="bang-gia" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center mb-10">
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Bảng giá Dịch vụ Chính thức
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Giá tính theo khối lượng/số lượng thực tế khi nhân viên cân đo tại cửa hàng Ly Ly 6.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {services.map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center"
                >
                  <h3 className="font-semibold text-slate-900 text-lg">{svc.name}</h3>
                  <div className="mt-3 text-2xl font-bold text-sky-600">
                    {formatVND(svc.price)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">/ {svc.unit}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Highlights */}
        <section className="border-t border-slate-200 bg-slate-50 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-6 bg-white">
                <ShieldCheck className="h-8 w-8 text-sky-600 mb-4" />
                <h3 className="font-semibold text-lg mb-2">Giặt riêng từng đơn</h3>
                <p className="text-sm text-slate-600">
                  Mỗi khách hàng được xử lý riêng biệt, đảm bảo vệ sinh và giữ gìn quần áo.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-6 bg-white">
                <Truck className="h-8 w-8 text-sky-600 mb-4" />
                <h3 className="font-semibold text-lg mb-2">Lấy &amp; giao tận nơi</h3>
                <p className="text-sm text-slate-600">
                  Linh hoạt chọn tự mang đến cửa hàng hoặc đặt lịch lấy đồ tận nhà.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-6 bg-white">
                <Clock className="h-8 w-8 text-sky-600 mb-4" />
                <h3 className="font-semibold text-lg mb-2">Theo dõi trực tuyến</h3>
                <p className="text-sm text-slate-600">
                  Cập nhật tiến độ từ lúc nhận đồ, đang giặt, đang sấy đến khi sẵn sàng.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="lien-he" className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600">
          <div className="flex items-center gap-3">
            <BrandLogo href="/" imageSize={38} showName={false} />
            <MapPin className="h-4 w-4 text-sky-600 shrink-0" />
            <span>
              Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ, Việt Nam
            </span>
          </div>
          <ShopContactLinks compact />
          <div>© 2026 Ly Ly 6.</div>
        </div>
      </footer>
    </div>
  );
}
