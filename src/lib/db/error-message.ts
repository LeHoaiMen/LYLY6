/** Đổi lỗi Prisma/phổ biến thành thông báo tiếng Việt có ý nghĩa cho API. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;

  const code = (error as { code?: unknown }).code;
  if (code === "P2022") {
    return "Cấu trúc database chưa sẵn sàng; cần áp dụng migration tương ứng trước khi thao tác.";
  }
  if (code === "P2002") {
    return "Dữ liệu này đã tồn tại, không thể ghi nhận trùng.";
  }
  if (code === "P2025") {
    return "Không tìm thấy bản ghi cần cập nhật.";
  }
  if (code === "P2003") {
    return "Dữ liệu liên quan không hợp lệ (khóa ngoại).";
  }
  return `${fallback}: ${error.message}`.slice(0, 300);
}
