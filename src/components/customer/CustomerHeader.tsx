"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck, LogOut, Menu, User, X } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { CustomerHeaderActions } from "@/components/customer/CustomerHeaderActions";

interface CustomerHeaderProps {
  user?: { fullName: string; role: string } | null;
  title?: string;
  rightHref?: string;
  rightLabel?: string;
  maxWidth?: "3xl" | "5xl";
}

export function CustomerHeader({
  user,
  title,
  rightHref,
  rightLabel,
  maxWidth = "5xl",
}: CustomerHeaderProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  const isStaff = Boolean(user && user.role !== "CUSTOMER");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div
        className={`mx-auto flex h-16 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 ${
          maxWidth === "3xl" ? "max-w-3xl" : "max-w-5xl"
        }`}
      >
        <BrandLogo href="/" imageSize={36} className="min-w-0" />

        {title ? (
          <h1 className="min-w-0 truncate text-sm font-bold sm:text-base lg:text-lg">
            {title}
          </h1>
        ) : (
          <span className="hidden sm:block" />
        )}

        <div className="hidden shrink-0 items-center gap-3 sm:flex">
          {rightHref && rightLabel ? (
            <Link
              href={rightHref}
              className="rounded-lg px-3 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50"
            >
              {rightLabel}
            </Link>
          ) : (
            <CustomerHeaderActions user={user ?? null} />
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Đóng menu" : "Mở menu"}
          aria-expanded={open}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 sm:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white sm:hidden">
          <nav
            className={`mx-auto flex flex-col gap-1 px-3 py-2 ${
              maxWidth === "3xl" ? "max-w-3xl" : "max-w-5xl"
            }`}
            aria-label="Menu điều hướng"
          >
            {!user ? (
              <>
                <MenuLink href="/dang-nhap" onClick={() => setOpen(false)}>
                  <User className="h-4 w-4" /> Đăng nhập
                </MenuLink>
                <MenuLink href="/dang-ky" onClick={() => setOpen(false)}>
                  <User className="h-4 w-4" /> Đăng ký
                </MenuLink>
                <MenuLink
                  href="/dang-nhap?next=%2Fdat-lich"
                  onClick={() => setOpen(false)}
                  primary
                >
                  <CalendarCheck className="h-4 w-4" /> Đặt lịch ngay
                </MenuLink>
              </>
            ) : (
              <>
                <MenuLink href="/dat-lich" onClick={() => setOpen(false)} primary>
                  <CalendarCheck className="h-4 w-4" /> Đặt lịch ngay
                </MenuLink>
                <MenuLink href="/don-hang" onClick={() => setOpen(false)}>
                  <User className="h-4 w-4" /> Đơn hàng của tôi
                </MenuLink>
                <MenuLink href="/tai-khoan" onClick={() => setOpen(false)}>
                  <User className="h-4 w-4" /> Tài khoản
                </MenuLink>
                {isStaff && (
                  <MenuLink href="/admin" onClick={() => setOpen(false)}>
                    <User className="h-4 w-4" /> Trang quản trị
                  </MenuLink>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" /> Đăng xuất
                </button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

function MenuLink({
  href,
  onClick,
  primary = false,
  children,
}: {
  href: string;
  onClick: () => void;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium ${
        primary
          ? "bg-sky-600 text-white hover:bg-sky-700"
          : "text-slate-700 hover:bg-slate-50"
      }`}
    >
      {children}
    </Link>
  );
}
