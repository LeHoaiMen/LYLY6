export type ProcessingStatus = "WAITING_FOR_WASH" | "WASHING" | "WASHED" | "DRYING" | "DRIED" | "COMPLETED";

/**
 * Ba trạng thái hiển thị thống nhất cho Admin và Customer.
 * Đây là tiến độ giặt sấy, KHÔNG phải trạng thái giao hàng/thanh toán.
 */
export type ProcessingDisplayStatus = "PENDING" | "WASHING" | "COMPLETED";

export const PROCESSING_DISPLAY_LABELS: Record<ProcessingDisplayStatus, string> = {
  PENDING: "Chờ xác nhận",
  WASHING: "Đang giặt",
  COMPLETED: "Hoàn tất xử lý",
};

export const PROCESSING_DISPLAY_STAGES: ProcessingDisplayStatus[] = [
  "PENDING",
  "WASHING",
  "COMPLETED",
];

/**
 * Ánh xạ 6 trạng thái lịch sử sang 3 trạng thái hiển thị.
 * WASHED/DRYING/DRIED vẫn là các bước trung gian của "Đang giặt",
 * không được hiểu là đã hoàn tất xử lý hay đã giao hàng.
 */
export function toProcessingDisplayStatus(
  status: ProcessingStatus | string | null | undefined
): ProcessingDisplayStatus {
  switch (status) {
    case "WAITING_FOR_WASH":
      return "PENDING";
    case "WASHING":
    case "WASHED":
    case "DRYING":
    case "DRIED":
      return "WASHING";
    case "COMPLETED":
      return "COMPLETED";
    default:
      return "PENDING";
  }
}

/** Nhãn hiển thị duy nhất cho mọi màn hình Admin/Customer. */
export function processingDisplayLabel(
  status: ProcessingStatus | string | null | undefined
): string {
  return PROCESSING_DISPLAY_LABELS[toProcessingDisplayStatus(status)];
}

/** Giá trị lưu vào DB khi nhân viên chọn một trạng thái hiển thị. */
export function toStoredProcessingStatus(
  status: ProcessingDisplayStatus
): ProcessingStatus {
  switch (status) {
    case "PENDING":
      return "WAITING_FOR_WASH";
    case "WASHING":
      return "WASHING";
    case "COMPLETED":
      return "COMPLETED";
  }
}

/** Các giá trị DB trung gian gộp vào một mốc hiển thị (dùng để lọc danh sách). */
export const PROCESSING_STORED_BY_DISPLAY: Record<ProcessingDisplayStatus, ProcessingStatus[]> = {
  PENDING: ["WAITING_FOR_WASH"],
  WASHING: ["WASHING", "WASHED", "DRYING", "DRIED"],
  COMPLETED: ["COMPLETED"],
};

/** Trạng thái Order legacy dùng khi đơn chưa có bản ghi OrderProcessing. */
export const ORDER_STATUS_BY_PROCESSING_DISPLAY: Record<ProcessingDisplayStatus, string[]> = {
  PENDING: ["PENDING_CONFIRMATION", "CONFIRMED", "RECEIVED"],
  WASHING: ["WASHING", "DRYING", "FOLDING"],
  COMPLETED: ["READY", "COMPLETED"],
};

export function canUpdateOrderProcessing(role: string): boolean {
  return role === "ADMIN" || role === "MANAGER" || role === "STAFF";
}

export function processingStatusFromLegacyOrder(status: string, requiresDrying: boolean): ProcessingStatus {
  switch (status) {
    case "WASHING": return "WASHING";
    case "DRYING": return requiresDrying ? "DRYING" : "WASHED";
    case "FOLDING": return requiresDrying ? "DRIED" : "WASHED";
    case "READY":
    case "COMPLETED": return "COMPLETED";
    default: return "WAITING_FOR_WASH";
  }
}

export function processingStages(requiresDrying: boolean): ProcessingStatus[] {
  return requiresDrying
    ? ["WAITING_FOR_WASH", "WASHING", "WASHED", "DRYING", "DRIED", "COMPLETED"]
    : ["WAITING_FOR_WASH", "WASHING", "WASHED", "COMPLETED"];
}
