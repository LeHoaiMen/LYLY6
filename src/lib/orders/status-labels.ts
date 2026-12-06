/**
 * Nhãn tiếng Việt cho các enum trạng thái. Chỉ dùng để HIỂN THỊ;
 * giá trị enum trong DB/API/logic nghiệp vụ giữ nguyên.
 * Khóa được liệt kê đúng theo enum trong prisma/schema.prisma.
 */
export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_CONFIRMATION: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  RECEIVED: "Đã nhận đồ",
  WASHING: "Đang giặt",
  DRYING: "Đang sấy",
  FOLDING: "Đang gấp",
  READY: "Sẵn sàng",
  DELIVERING: "Đang giao",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  UNPAID: "Chưa thanh toán",
  PARTIAL: "Thanh toán một phần",
  PAID: "Đã thanh toán",
  PARTIALLY_REFUNDED: "Hoàn tiền một phần",
  REFUNDED: "Đã hoàn tiền",
};

export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ xử lý",
  ASSIGNED: "Đã phân công",
  IN_PROGRESS: "Đang thực hiện",
  COMPLETED: "Hoàn tất",
  FAILED: "Thất bại",
};

const UNKNOWN_LABEL = "Trạng thái đang cập nhật";

export function orderStatusLabel(status: string | null | undefined): string {
  return (status && ORDER_STATUS_LABELS[status]) || UNKNOWN_LABEL;
}

export function paymentStatusLabel(status: string | null | undefined): string {
  return (status && PAYMENT_STATUS_LABELS[status]) || UNKNOWN_LABEL;
}

export function deliveryStatusLabel(status: string | null | undefined): string {
  return (status && DELIVERY_STATUS_LABELS[status]) || UNKNOWN_LABEL;
}
