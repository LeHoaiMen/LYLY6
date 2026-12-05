import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import { STORE_PHONE, STORE_PHONE_HREF, STORE_ZALO_HREF } from "@/lib/store-contact";

export const instant = false;

export default async function AdminSettingsPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect(user?.role === "SHIPPER" ? "/admin/deliveries" : "/admin/orders");
  }

  const branch = await prisma.branch.findUnique({
    where: { code: "LL6-CT01" },
    select: { code: true, name: true, address: true, phone: true },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Cài đặt Cửa hàng</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 text-sm">
        <div>
          <span className="font-medium text-slate-700">Mã chi nhánh: </span>
          <span className="text-slate-900">{branch?.code ?? "LL6-CT01"}</span>
        </div>
        <div>
          <span className="font-medium text-slate-700">Tên cửa hàng: </span>
          <span className="text-slate-900">{branch?.name ?? "Ly Ly 6 - Hậu Thạnh Mỹ"}</span>
        </div>
        <div>
          <span className="font-medium text-slate-700">Địa chỉ: </span>
          <span className="text-slate-900">{branch?.address ?? "Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ, Việt Nam"}</span>
        </div>
        <div>
          <span className="font-medium text-slate-700">Số điện thoại liên hệ: </span>
          <a href={STORE_PHONE_HREF} className="text-sky-700 hover:underline">{STORE_PHONE}</a>
        </div>
        <div><span className="font-medium text-slate-700">Zalo: </span><a href={STORE_ZALO_HREF} target="_blank" rel="noopener noreferrer" className="text-sky-700 hover:underline">zalo.me/{STORE_PHONE}</a></div>
      </div>
    </div>
  );
}
