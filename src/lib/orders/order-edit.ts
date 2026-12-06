/** Các quy tắc tài chính thuần khi sửa đơn, dùng chung API và test. */

export function canApplyEditedTotal(newTotal: number, netPaid: number): boolean {
  return (
    Number.isFinite(newTotal) &&
    Number.isFinite(netPaid) &&
    newTotal >= 0 &&
    newTotal >= netPaid
  );
}

export function editedDebtAmount(newTotal: number, netPaid: number): number {
  return Math.max(0, newTotal - netPaid);
}

/**
 * Trả về null khi đơn đã có hoàn tiền: giữ nguyên trạng thái hoàn tiền cũ,
 * không tự ý chuyển sang PAID/PARTIAL (BR-09/BR-10).
 */
export function editedPaymentStatus(
  newTotal: number,
  netPaid: number,
  hasRefund: boolean
): "PAID" | "PARTIAL" | "UNPAID" | null {
  if (hasRefund) return null;
  if (newTotal > 0 && netPaid >= newTotal) return "PAID";
  if (netPaid > 0) return "PARTIAL";
  return "UNPAID";
}
