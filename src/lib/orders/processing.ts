export type ProcessingStatus = "WAITING_FOR_WASH" | "WASHING" | "WASHED" | "DRYING" | "DRIED" | "COMPLETED";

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
