"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { NewOrderSoundControl } from "@/components/admin/NewOrderSoundControl";
import { PushNotificationControl } from "@/components/admin/PushNotificationControl";
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Tags,
  CreditCard,
  Truck,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Receipt,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard, roles: ["ADMIN", "MANAGER"] },
  { href: "/admin/orders", label: "Đơn hàng", icon: ShoppingBag, roles: ["ADMIN", "MANAGER", "STAFF"] },
  { href: "/admin/customers", label: "Khách hàng", icon: Users, roles: ["ADMIN", "MANAGER", "STAFF"] },
  { href: "/admin/services", label: "Dịch vụ & Bảng giá", icon: Tags, roles: ["ADMIN", "MANAGER", "STAFF"] },
  { href: "/admin/payments", label: "Thanh toán", icon: CreditCard, roles: ["ADMIN", "MANAGER", "STAFF"] },
  { href: "/admin/expenses", label: "Chi phí vận hành", icon: Receipt, roles: ["ADMIN", "MANAGER", "STAFF"] },
  { href: "/admin/deliveries", label: "Giao nhận", icon: Truck, roles: ["ADMIN", "MANAGER", "SHIPPER"] },
  { href: "/admin/reports", label: "Báo cáo doanh thu", icon: BarChart3, roles: ["ADMIN", "MANAGER"] },
  { href: "/admin/settings", label: "Cài đặt cửa hàng", icon: Settings, roles: ["ADMIN"] },
];

interface AdminShellProps {
  user: {
    fullName: string;
    role: string;
  };
  children: React.ReactNode;
}

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/dang-nhap");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200">
          <BrandLogo href="/admin" imageSize={38} showName={false} />
          <span className="ml-2 mr-auto font-semibold text-slate-900">Ly Ly 6 Admin</span>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.filter((item) => item.roles.includes(user.role)).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Đăng xuất
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block text-sm text-slate-500">
            Hệ thống quản lý cửa hàng giặt sấy Ly Ly 6
          </div>
          <div className="flex items-center gap-3">
            {["ADMIN", "MANAGER", "STAFF"].includes(user.role) && (
              <NewOrderSoundControl
                canViewCustomer={["ADMIN", "MANAGER"].includes(user.role)}
              />
            )}
            {user.role === "ADMIN" && <PushNotificationControl />}
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium text-slate-900">
                {user.fullName}
              </div>
              <div className="text-xs text-slate-500">{user.role}</div>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
