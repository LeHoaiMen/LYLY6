import { Suspense } from "react";
import CustomerOrderDetailClient from "./CustomerOrderDetailClient";

export default function CustomerOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-50 p-8 text-center text-sm text-slate-500">Đang tải chi tiết đơn hàng…</main>}>
      <CustomerOrderDetailClient params={params} />
    </Suspense>
  );
}
