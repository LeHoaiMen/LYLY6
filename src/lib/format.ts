const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh";

export function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(amount);
}

function vietnamParts(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: VIETNAM_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
}

function part(parts: Intl.DateTimeFormatPart[], type: string): string {
  return parts.find((item) => item.type === type)?.value ?? "";
}

/**
 * Thời gian đặt đơn, luôn theo Asia/Ho_Chi_Minh.
 * Mặc định `06/12/2026 – 21:39`; thêm giây khi cần xem chi tiết.
 */
export function formatOrderPlacedAt(
  value: string | Date,
  withSeconds = false
): string {
  const parts = vietnamParts(value);
  const date = `${part(parts, "day")}/${part(parts, "month")}/${part(parts, "year")}`;
  const time = `${part(parts, "hour")}:${part(parts, "minute")}`;
  return withSeconds ? `${date} – ${time}:${part(parts, "second")}` : `${date} – ${time}`;
}

/** Dùng cho các mốc thời gian khác (cập nhật tiến độ, giao dịch…). */
export function formatDateTimeVN(value: string | Date): string {
  return formatOrderPlacedAt(value, true);
}
