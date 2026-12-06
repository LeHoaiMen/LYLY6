// Hàm thuần, dùng được cả trên server lẫn client.
// `roundingRule` nhận dạng chuỗi của enum RoundingRule để không kéo Prisma
// client vào browser bundle khi dùng lại để tính trước tổng tiền trên UI.
export function calculateBillableWeight(
  actualWeight: number,
  minWeight: number | null,
  roundingRule: string
): number {
  let weight = actualWeight;

  if (minWeight !== null && weight < minWeight) {
    weight = minWeight;
  }

  if (roundingRule === "CEIL_0_5") {
    weight = Math.ceil(weight * 2) / 2;
  } else if (roundingRule === "CEIL_1") {
    weight = Math.ceil(weight);
  }

  return Number(weight.toFixed(2));
}

export function calculateItemSubtotal(
  billableWeight: number,
  unitPrice: number,
  surcharge: number
): number {
  return Math.round(billableWeight * unitPrice) + surcharge;
}
