import { ReadOnlyLocationMap } from "@/components/maps/ReadOnlyLocationMapLoader";
import { normalizeCoordinates } from "@/lib/maps/location";

interface OrderLocation {
  id: string;
  addressType: "PICKUP" | "DELIVERY";
  fullAddress: string;
  latitude: number | null;
  longitude: number | null;
  locationNotes: string | null;
}

export function OrderLocationSection({ locations }: { locations: OrderLocation[] }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Bản đồ vị trí giao nhận</h2>
        <p className="mt-1 text-sm text-slate-500">
          Vị trí và ghi chú được lưu từ thông tin khách đã gửi.
        </p>
      </div>

      {locations.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
          Đơn hàng chưa có địa chỉ giao nhận để hiển thị.
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {locations.map((location) => {
            const label = location.addressType === "PICKUP" ? "Vị trí lấy đồ" : "Vị trí giao đồ";
            const coordinates = normalizeCoordinates(location.latitude, location.longitude);
            const mapQuery = coordinates
              ? `${coordinates.latitude},${coordinates.longitude}`
              : location.fullAddress;

            return (
              <article key={location.id} className="min-w-0 rounded-lg border border-slate-200 p-3 sm:p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{label}</h3>
                  <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800">
                    {location.addressType === "PICKUP" ? "Lấy đồ" : "Giao đồ"}
                  </span>
                </div>

                <ReadOnlyLocationMap
                  latitude={location.latitude}
                  longitude={location.longitude}
                  label={label.toLowerCase()}
                />

                <dl className="mt-4 space-y-2 text-sm">
                  <div>
                    <dt className="font-medium text-slate-700">Địa chỉ đầy đủ</dt>
                    <dd className="mt-0.5 break-words text-slate-600">{location.fullAddress}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-700">Tọa độ</dt>
                    <dd className="mt-0.5 text-slate-600">
                      {coordinates
                        ? `${coordinates.latitude}, ${coordinates.longitude}`
                        : "Chưa có tọa độ"}
                    </dd>
                  </div>
                  {location.locationNotes && (
                    <div>
                      <dt className="font-medium text-slate-700">Ghi chú vị trí</dt>
                      <dd className="mt-0.5 break-words text-slate-600">{location.locationNotes}</dd>
                    </div>
                  )}
                </dl>

                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-10 items-center rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
                >
                  Mở vị trí trên Google Maps
                </a>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
