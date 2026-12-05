import { RoundingRule } from "@prisma/client";

export function calculateBillableWeight(
  actualWeight: number,
  minWeight: number | null,
  roundingRule: RoundingRule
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

