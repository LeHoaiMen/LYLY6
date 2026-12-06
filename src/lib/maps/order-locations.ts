import { normalizeCoordinates } from "./location";

export type LocationAddressType = "PICKUP" | "DELIVERY";

export interface OrderMapMarker {
  key: string;
  latitude: number;
  longitude: number;
  label: string;
  color: string;
}

export function coordinatesKey(latitude: number, longitude: number): string {
  return `${latitude.toFixed(7)},${longitude.toFixed(7)}`;
}

/** Gộp các địa chỉ thành danh sách ghim; trùng tọa độ thì chỉ giữ một ghim. */
export function buildOrderMapMarkers(
  locations: OrderLocationSnapshot[]
): OrderMapMarker[] {
  const markers = new Map<string, OrderMapMarker>();

  for (const location of locations) {
    const coordinates = normalizeCoordinates(location.latitude, location.longitude);
    if (!coordinates) continue;

    const key = coordinatesKey(coordinates.latitude, coordinates.longitude);
    const existing = markers.get(key);
    const isPickup = location.addressType === "PICKUP";
    const label = isPickup ? "Lấy đồ" : "Giao đồ";
    const color = isPickup ? "#2563EB" : "#F59E0B";

    if (!existing) {
      markers.set(key, { key, ...coordinates, label, color });
      continue;
    }
    if (existing.label !== label) {
      existing.label = "Lấy & giao đồ";
      existing.color = "#2563EB";
    }
  }

  return Array.from(markers.values());
}

export interface OrderLocationSnapshot {
  id: string;
  addressType: LocationAddressType;
  fullAddress: string;
  latitude: number | null;
  longitude: number | null;
  locationNotes: string | null;
  confirmedAt: Date | null;
}

interface StoredOrderAddress {
  id: string;
  addressType: LocationAddressType;
  fullAddress: string;
  latitude: unknown;
  longitude: unknown;
  locationNotes: string | null;
  confirmedAt: Date | null;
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
    confirmedAt: address.confirmedAt,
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
      confirmedAt: null,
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
      confirmedAt: null,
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
      confirmedAt: null,
    });
    existingTypes.add(task.taskType);
  }

  return locations;
}
