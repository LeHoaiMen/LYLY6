"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LogOut, User } from "lucide-react";

interface CustomerHeaderActionsProps {
  user: {
    fullName: string;
    role: string;
  } | null;
}

export function CustomerHeaderActions({ user }: CustomerHeaderActionsProps) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  if (!user) {
    return (
      <div className="flex items-center gap-2 sm:gap-3">
        <Link href="/dang-nhap">
          <Button variant="ghost" size="sm">
            Đăng nhập
          </Button>
        </Link>
        <Link href="/dang-ky">
          <Button variant="outline" size="sm">
            Đăng ký
          </Button>
        </Link>
        <Link href="/dang-nhap">
          <Button size="sm" className="bg-sky-600 hover:bg-sky-700 text-white">
            Đặt lịch ngay
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <div className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-slate-700">
        <User className="h-4 w-4 text-sky-600" />
        <span>{user.fullName}</span>
      </div>
      <Link href="/dat-lich">
        <Button size="sm" className="bg-sky-600 hover:bg-sky-700 text-white">
          Đặt lịch ngay
        </Button>
      </Link>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleLogout}
        className="text-red-600 hover:text-red-700 hover:bg-red-50"
      >
        <LogOut className="h-4 w-4 sm:mr-1" />
        <span className="hidden sm:inline">Đăng xuất</span>
      </Button>
    </div>
  );
}
