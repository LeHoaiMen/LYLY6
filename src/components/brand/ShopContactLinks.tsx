import { MessageCircle, Phone } from "lucide-react";
import { STORE_PHONE, STORE_PHONE_HREF, STORE_ZALO_HREF } from "@/lib/store-contact";

export function ShopContactLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${compact ? "text-sm" : "text-sm"}`}>
      <a href={STORE_PHONE_HREF} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-800 hover:border-sky-300 hover:text-sky-700">
        <Phone className="h-4 w-4" /> Gọi {STORE_PHONE}
      </a>
      <a href={STORE_ZALO_HREF} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 font-medium text-sky-800 hover:bg-sky-100">
        <MessageCircle className="h-4 w-4" /> Zalo Ly Ly 6
      </a>
    </div>
  );
}
