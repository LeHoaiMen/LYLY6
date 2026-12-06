import { redirect } from "next/navigation";

/** Trang quy trình cũ: tiến độ giặt sấy đã gộp vào chi tiết đơn hàng. */
export default function LegacyWorkflowPage() {
  redirect("/admin/orders");
}
