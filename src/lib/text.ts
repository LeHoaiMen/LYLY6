/**
 * Chuẩn hoá chuỗi để tìm kiếm tiếng Việt không phân biệt dấu.
 * Ví dụ: "Lê Hoài Mến" -> "le hoai men", "Đường" -> "duong".
 */
export function removeVietnameseDiacritics(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}
