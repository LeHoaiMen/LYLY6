import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";
import { getRoleHomePath } from "@/lib/auth/login-redirect";
import { BrandLogo } from "@/components/brand/BrandLogo";
import BottomNavigation from "@/components/customer/BottomNavigation";
import { ShopContactLinks } from "@/components/brand/ShopContactLinks";
import AccountLogoutButton from "@/components/customer/AccountLogoutButton";
import {
  CalendarCheck,
  MapPin,
  Phone,
  ShoppingBag,
  User,
} from "lucide-react";

export const instant = false;

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/dang-nhap?next=%2Ftai-khoan");
  }
  if (user.role !== "CUSTOMER") {
    redirect(getRoleHomePath(user.role));
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo href="/" imageSize={40} />
          <h1 className="text-base font-bold sm:text-lg">Tài khoản</h1>
          <Link
            href="/don-hang"
            className="rounded-lg px-3 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50"
          >
            Đơn hàng
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-10 pt-5 sm:px-6 sm:pt-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-base font-semibold">Thông tin cá nhân</h2>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <p>
              <span className="text-slate-500">Họ tên:</span>{" "}
              <span className="font-medium">{user.fullName}</span>
            </p>
            <p>
              <span className="text-slate-500">Số điện thoại:</span>{" "}
              <span className="font-medium">{user.phone ?? "Chưa cập nhật"}</span>
            </p>
            <p>
              <span className="text-slate-500">Loại tài khoản:</span>{" "}
              <span className="font-medium">Khách hàng</span>
            </p>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Hiện chưa có API chỉnh sửa hồ sơ hoặc đổi mật khẩu cho khách hàng.
            Nếu cần thay đổi thông tin, vui lòng liên hệ cửa hàng.
          </p>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/don-hang"
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-sky-300"
          >
            <ShoppingBag className="h-5 w-5 shrink-0 text-[#2563EB]" />
            <span>
              <span className="block text-sm font-semibold">Đơn hàng của tôi</span>
              <span className="block text-xs text-slate-500">
                Xem tiến độ và lịch sử
              </span>
            </span>
          </Link>
          <Link
            href="/dat-lich"
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-sky-300"
          >
            <CalendarCheck className="h-5 w-5 shrink-0 text-[#2563EB]" />
            <span>
              <span className="block text-sm font-semibold">Đặt lịch giặt sấy</span>
              <span className="block text-xs text-slate-500">
                Gửi yêu cầu mới
              </span>
            </span>
          </Link>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-base font-semibold">Liên hệ cửa hàng</h2>
          </div>
          <div className="mt-3">
            <ShopContactLinks compact />
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs text-slate-500">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
            Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <AccountLogoutButton />
        </section>
      </main>

      <BottomNavigation />
    </div>
  );
}
