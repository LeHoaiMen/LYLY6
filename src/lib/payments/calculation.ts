import type { PaymentStatus } from "@prisma/client";

export interface LedgerEntry {
  type: "PAYMENT" | "REFUND";
  amount: number;
}

/** Tính lại paidAmount/debtAmount/paymentStatus theo BR-09, không đụng giao dịch cũ. */
export function calculatePaymentState(
  totalAmount: number,
  entries: LedgerEntry[]
): {
  totalPayment: number;
  totalRefund: number;
  netPaidAmount: number;
  debtAmount: number;
  paymentStatus: PaymentStatus;
} {
  const totalPayment = entries
    .filter((entry) => entry.type === "PAYMENT")
    .reduce((sum, entry) => sum + entry.amount, 0);
  const totalRefund = entries
    .filter((entry) => entry.type === "REFUND")
    .reduce((sum, entry) => sum + entry.amount, 0);
  const netPaidAmount = totalPayment - totalRefund;
  const debtAmount = Math.max(0, totalAmount - netPaidAmount);

  let paymentStatus: PaymentStatus = "UNPAID";
  if (totalRefund > 0) {
    paymentStatus = netPaidAmount <= 0 ? "REFUNDED" : "PARTIALLY_REFUNDED";
  } else if (netPaidAmount >= totalAmount && totalAmount > 0) {
    paymentStatus = "PAID";
  } else if (netPaidAmount > 0) {
    paymentStatus = "PARTIAL";
  }

  return {
    totalPayment,
    totalRefund,
    netPaidAmount,
    debtAmount,
    paymentStatus,
  };
}
