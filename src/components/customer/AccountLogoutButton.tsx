"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";

export default function AccountLogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Không thể đăng xuất");
      router.push("/dang-nhap");
      router.refresh();
    } catch {
      setError("Không thể đăng xuất. Vui lòng thử lại.");
      setLoading(false);
    }
  }

  return (
    <div>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      <Button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        className="min-h-[48px] w-full border-red-200 bg-white text-red-600 hover:bg-red-50"
        variant="outline"
      >
        <LogOut className="mr-2 h-4 w-4" />
        {loading ? "Đang đăng xuất..." : "Đăng xuất"}
      </Button>
    </div>
  );
}
