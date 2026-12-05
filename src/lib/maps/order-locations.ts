export type LocationAddressType = "PICKUP" | "DELIVERY";

export interface OrderLocationSnapshot {
  id: string;
  addressType: LocationAddressType;
  fullAddress: string;
  latitude: number | null;
  longitude: number | null;
  locationNotes: string | null;
}

interface StoredOrderAddress {
  id: string;
  addressType: LocationAddressType;
  fullAddress: string;
  latitude: unknown;
  longitude: unknown;
  locationNotes: string | null;
}

interface StoredDeliveryAddress {
  taskType: LocationAddressType;
  address: string;
}

export function buildOrderLocationSnapshots(input: {
  addresses: StoredOrderAddress[];
  pickupAddress: string | null;
  notes?: string | null;
  deliveryTasks: StoredDeliveryAddress[];
}): OrderLocationSnapshot[] {
  const locations: OrderLocationSnapshot[] = input.addresses.map((address) => ({
    id: address.id,
    addressType: address.addressType,
    fullAddress: address.fullAddress,
    latitude: address.latitude === null ? null : Number(address.latitude),
    longitude: address.longitude === null ? null : Number(address.longitude),
    locationNotes: address.locationNotes,
  }));
  const existingTypes = new Set(locations.map((location) => location.addressType));

  if (!existingTypes.has("PICKUP") && input.pickupAddress) {
    locations.push({
      id: "legacy-pickup-address",
      addressType: "PICKUP",
      fullAddress: input.pickupAddress,
      latitude: null,
      longitude: null,
      locationNotes: null,
    });
    existingTypes.add("PICKUP");
  }

  const legacyDelivery = input.notes
    ?.split(" | ")
    .find((part) => part.startsWith("Địa chỉ giao riêng: "))
    ?.slice("Địa chỉ giao riêng: ".length)
    .trim();
  if (!existingTypes.has("DELIVERY") && legacyDelivery) {
    locations.push({
      id: "legacy-delivery-note-address",
      addressType: "DELIVERY",
      fullAddress: legacyDelivery,
      latitude: null,
      longitude: null,
      locationNotes: null,
    });
    existingTypes.add("DELIVERY");
  }

  for (const task of input.deliveryTasks) {
    if (existingTypes.has(task.taskType)) continue;
    locations.push({
      id: `legacy-${task.taskType.toLowerCase()}-address`,
      addressType: task.taskType,
      fullAddress: task.address,
      latitude: null,
      longitude: null,
      locationNotes: null,
    });
    existingTypes.add(task.taskType);
  }

  return locations;
}
