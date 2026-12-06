import { calculateBillableWeight, calculateItemSubtotal } from "@/lib/pricing";

export interface CompletionPricingItem {
  id: string;
  serviceName: string;
  unit: string;
  unitPrice: number;
  minWeight: number | null;
  roundingRule: string;
  surcharge: number;
}

export interface PricedCompletionItem {
  id: string;
  actualWeight: number;
  billableWeight: number;
  subtotal: number;
}

/** Tính lại giá khi hoàn tất giặt, dùng snapshot đơn giá của OrderItem. */
export function calculateCompletionPricing(
  items: CompletionPricingItem[],
  weights: Record<string, number>,
  deliveryFee: number,
  discount: number,
  netPaid: number
): {
  priced: PricedCompletionItem[];
  subtotal: number;
  total: number;
  debt: number;
} {
  const priced = items.map((item) => {
    const actualWeight = weights[item.id];
    const billableWeight = calculateBillableWeight(
      actualWeight,
      item.minWeight,
      item.roundingRule
    );
    return {
      id: item.id,
      actualWeight,
      billableWeight,
      subtotal: calculateItemSubtotal(billableWeight, item.unitPrice, item.surcharge),
    };
  });
  const subtotal = priced.reduce((sum, item) => sum + item.subtotal, 0);
  const total = Math.max(0, subtotal + deliveryFee - discount);
  return {
    priced,
    subtotal,
    total,
    debt: Math.max(0, total - netPaid),
  };
}
