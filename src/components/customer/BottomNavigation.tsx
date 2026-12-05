"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Truck, ShoppingBag, User } from "lucide-react";

interface BottomNavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  match: (pathname: string) => boolean;
}

const NAV_ITEMS: BottomNavItem[] = [
  {
    href: "/",
    label: "Trang chủ",
    icon: Home,
    match: (pathname) => pathname === "/",
  },
  {
    href: "/dat-lich",
    label: "Đặt lịch",
    icon: Truck,
    match: (pathname) => pathname.startsWith("/dat-lich"),
  },
  {
    href: "/don-hang",
    label: "Đơn hàng",
    icon: ShoppingBag,
    match: (pathname) => pathname.startsWith("/don-hang"),
  },
  {
    href: "/tai-khoan",
    label: "Tài khoản",
    icon: User,
    match: (pathname) => pathname.startsWith("/tai-khoan"),
  },
];

/** Chỉ các trang khách hàng mới được phép hiển thị thanh điều hướng này. */
function isCustomerArea(pathname: string): boolean {
  if (pathname.startsWith("/admin")) return false;
  if (pathname.startsWith("/api")) return false;
  return NAV_ITEMS.some((item) => item.match(pathname));
}

export default function BottomNavigation() {
  const pathname = usePathname();

  if (!isCustomerArea(pathname)) return null;

  return (
    <>
      {/* Khoảng đệm giữ chỗ cho thanh cố định, tránh che nội dung và nút cuối trang. */}
      <div aria-hidden="true" className="h-[76px] shrink-0" />

      <nav
        aria-label="Điều hướng khách hàng"
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white/95 backdrop-blur-md pt-2"
        style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto flex w-full max-w-md items-center justify-around px-2">
          {NAV_ITEMS.map((item) => {
            const isActive = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className="flex min-w-[72px] min-h-[56px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              >
                <Icon
                  className={`h-5 w-5 shrink-0 transition-colors ${
                    isActive ? "text-sky-600" : "text-slate-400"
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] font-medium leading-tight transition-colors ${
                    isActive ? "text-sky-600" : "text-slate-500"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
