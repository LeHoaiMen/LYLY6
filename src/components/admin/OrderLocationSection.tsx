import Link from "next/link";
import { ReadOnlyLocationMap } from "@/components/maps/ReadOnlyLocationMapLoader";
import { normalizeCoordinates } from "@/lib/maps/location";
import { buildOrderMapMarkers, coordinatesKey } from "@/lib/maps/order-locations";

interface OrderLocation {
  id: string;
  addressType: "PICKUP" | "DELIVERY";
  fullAddress: string;
  latitude: number | null;
  longitude: number | null;
  locationNotes: string | null;
  confirmedAt: Date | null;
}

function coordsText(coordinates: { latitude: number; longitude: number } | null) {
  if (!coordinates) return "Chưa có tọa độ";
  return `${coordinates.latitude}, ${coordinates.longitude}`;
}

function mapQueryFor(location: OrderLocation | undefined) {
  if (!location) return "Ly Ly 6";
  const coordinates = normalizeCoordinates(location.latitude, location.longitude);
  return coordinates
    ? `${coordinates.latitude},${coordinates.longitude}`
    : location.fullAddress || "Ly Ly 6";
}

function AddressBlock({
  title,
  location,
}: {
  title: string;
  location?: OrderLocation;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {location && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              location.confirmedAt
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {location.confirmedAt ? "Đã xác nhận" : "Địa chỉ lịch sử"}
          </span>
        )}
      </div>
      {location ? (
        <>
          <p className="mt-2 break-words text-sm text-slate-700">
            {location.fullAddress || "Chưa có địa chỉ"}
          </p>
          {location.locationNotes && (
            <p className="mt-1 break-words text-xs text-slate-600">
              Ghi chú: {location.locationNotes}
            </p>
          )}
          {location.confirmedAt && (
            <p className="mt-1 text-xs text-slate-500">
              Xác nhận lúc: {location.confirmedAt.toLocaleString("vi-VN")}
            </p>
          )}
          <Link
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQueryFor(location))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-xs font-medium text-sky-700 hover:underline"
          >
            Mở riêng địa chỉ này
          </Link>
        </>
      ) : (
        <p className="mt-2 text-sm text-slate-500">Không có địa chỉ này trong đơn.</p>
      )}
    </div>
  );
}

export function OrderLocationSection({ locations }: { locations: OrderLocation[] }) {
  if (locations.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-slate-900">Bản đồ vị trí giao nhận</h2>
        <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
          Đơn hàng chưa có địa chỉ giao nhận để hiển thị.
        </div>
      </section>
    );
  }

  const pickup = locations.find((location) => location.addressType === "PICKUP");
  const delivery = locations.find((location) => location.addressType === "DELIVERY");
  const markers = buildOrderMapMarkers(locations);
  const pickupCoordinates = normalizeCoordinates(pickup?.latitude, pickup?.longitude);
  const deliveryCoordinates = normalizeCoordinates(delivery?.latitude, delivery?.longitude);
  const sameCoordinates =
    pickupCoordinates !== null &&
    deliveryCoordinates !== null &&
    coordinatesKey(pickupCoordinates.latitude, pickupCoordinates.longitude) ===
      coordinatesKey(deliveryCoordinates.latitude, deliveryCoordinates.longitude);

  let mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    mapQueryFor(pickup ?? delivery)
  )}`;
  if (pickupCoordinates && deliveryCoordinates && !sameCoordinates) {
    mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
      coordsText(pickupCoordinates)
    )}&destination=${encodeURIComponent(coordsText(deliveryCoordinates))}`;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Bản đồ vị trí giao nhận</h2>
        <p className="mt-1 text-sm text-slate-500">
          Một bản đồ cho toàn bộ địa chỉ của đơn. Ghim được phân biệt theo lấy đồ và giao đồ.
        </p>
      </div>

      <ReadOnlyLocationMap markers={markers} label="vị trí giao nhận" />

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <AddressBlock title="Địa chỉ nhận đồ" location={pickup} />
        <AddressBlock title="Địa chỉ giao đồ" location={delivery} />
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
        <h3 className="font-semibold text-slate-900">Tọa độ</h3>
        {sameCoordinates ? (
          <p className="mt-1 text-slate-600">
            Cả hai vị trí: {coordsText(pickupCoordinates)}
          </p>
        ) : (
          <div className="mt-1 space-y-1 text-slate-600">
            <p>Lấy đồ: {coordsText(pickupCoordinates)}</p>
            <p>Giao đồ: {coordsText(deliveryCoordinates)}</p>
          </div>
        )}
      </div>

      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-10 items-center rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
      >
        Mở vị trí trên Google Maps
      </a>
    </section>
  );
}
