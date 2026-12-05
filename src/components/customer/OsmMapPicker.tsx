"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_CONFIG } from "@/lib/map-config";
import { Button } from "@/components/ui/button";

maplibregl.setWorkerUrl(MAP_CONFIG.workerUrl);
import {
  LocateFixed,
  Plus,
  Minus,
  MapPin,
} from "lucide-react";

export interface SelectedAddressValue {
  fullAddress: string;
  latitude: number | null;
  longitude: number | null;
  locationNotes: string;
  source: "PIN_DRAG" | "GPS" | "MANUAL";
  gpsAccuracyMeters?: number | null;
}

interface OsmMapPickerProps {
  title: string;
  value: SelectedAddressValue;
  onChange: (val: SelectedAddressValue) => void;
}

export function OsmMapPicker({ title, value, onChange }: OsmMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const latestValueRef = useRef(value);

  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialLng = value.longitude ?? MAP_CONFIG.defaultCenter[0];
    const initialLat = value.latitude ?? MAP_CONFIG.defaultCenter[1];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: [MAP_CONFIG.tileUrl],
            tileSize: 256,
            attribution: MAP_CONFIG.attribution,
          },
        },
        layers: [
          {
            id: "osm-tiles",
            type: "raster",
            source: "osm",
            minzoom: 0,
            maxzoom: 19,
          },
        ],
      },
      center: [initialLng, initialLat],
      zoom: MAP_CONFIG.defaultZoom,
      attributionControl: { compact: false },
    });

    const hasSavedCoordinates = value.latitude !== null && value.longitude !== null;
    const marker = hasSavedCoordinates
      ? new maplibregl.Marker({ draggable: true, color: "#0284c7" })
          .setLngLat([initialLng, initialLat])
          .addTo(map)
      : null;

    function updateCoords(lng: number, lat: number) {
      const current = latestValueRef.current;
      onChange({
        ...current,
        latitude: Number(lat.toFixed(7)),
        longitude: Number(lng.toFixed(7)),
        source: "PIN_DRAG",
      });
    }

    function attachDragHandler(pin: maplibregl.Marker) {
      pin.on("dragend", () => {
        const lngLat = pin.getLngLat();
        updateCoords(lngLat.lng, lngLat.lat);
      });
    }

    markerRef.current = marker;
    if (marker) attachDragHandler(marker);

    map.on("click", (e: maplibregl.MapMouseEvent) => {
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ draggable: true, color: "#0284c7" })
          .setLngLat([e.lngLat.lng, e.lngLat.lat])
          .addTo(map);
        attachDragHandler(markerRef.current);
      } else {
        markerRef.current.setLngLat([e.lngLat.lng, e.lngLat.lat]);
      }
      updateCoords(e.lngLat.lng, e.lngLat.lat);
    });

    map.on("load", () => setMapReady(true));

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(mapContainerRef.current);

    mapRef.current = map;

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setGpsStatus("Trình duyệt không hỗ trợ định vị GPS.");
      return;
    }

    setGpsStatus("Đang lấy vị trí hiện tại...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setGpsStatus(
          `Đã lấy vị trí GPS (sai số tham khảo: ~${Math.round(accuracy)} m).`
        );

        if (mapRef.current) {
          mapRef.current.flyTo({ center: [longitude, latitude], zoom: 16 });
          if (!markerRef.current) {
            markerRef.current = new maplibregl.Marker({ draggable: true, color: "#0284c7" })
              .setLngLat([longitude, latitude])
              .addTo(mapRef.current);
            markerRef.current.on("dragend", () => {
              const lngLat = markerRef.current?.getLngLat();
              if (lngLat) {
                onChange({
                  ...latestValueRef.current,
                  latitude: Number(lngLat.lat.toFixed(7)),
                  longitude: Number(lngLat.lng.toFixed(7)),
                  source: "PIN_DRAG",
                });
              }
            });
          } else {
            markerRef.current.setLngLat([longitude, latitude]);
          }
        }

        onChange({
          ...latestValueRef.current,
          latitude: Number(latitude.toFixed(7)),
          longitude: Number(longitude.toFixed(7)),
          source: "GPS",
          gpsAccuracyMeters: Number(accuracy.toFixed(2)),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus(
            "Bạn đã từ chối quyền định vị. Vui lòng kéo ghim trên bản đồ và nhập địa chỉ."
          );
        } else {
          setGpsStatus("Không thể lấy vị trí GPS lúc này. Vui lòng chọn thủ công.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4 w-full max-w-full overflow-x-hidden">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
          <MapPin className="h-4 w-4 text-sky-600 shrink-0" />
          {title}
        </h3>
      </div>

      {/* Laptop/Desktop: Bản đồ 62% bên trái, thông tin 38% bên phải. Mobile: Nhập địa chỉ trên, bản đồ dưới */}
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="w-full lg:w-[62%] order-2 lg:order-1">
          <div className="relative h-[360px] sm:h-[420px] lg:h-[520px] w-full rounded-xl overflow-hidden border border-slate-300 bg-slate-200">
            {!mapReady && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100 text-xs text-slate-500">
                Đang tải bản đồ OpenStreetMap...
              </div>
            )}
            <div ref={mapContainerRef} className="h-full w-full" />

            {/* Nút điều khiển cảm ứng >= 44x44px (đặt góc trên phải để không che attribution ở góc dưới) */}
            <div className="absolute right-3 top-3 z-10 flex flex-col gap-2">
              <button
                type="button"
                aria-label="Phóng to"
                onClick={() => mapRef.current?.zoomIn()}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white shadow border border-slate-200 text-slate-700 active:bg-slate-100"
              >
                <Plus className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Thu nhỏ"
                onClick={() => mapRef.current?.zoomOut()}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white shadow border border-slate-200 text-slate-700 active:bg-slate-100"
              >
                <Minus className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Lấy vị trí hiện tại"
                onClick={handleUseCurrentLocation}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-sky-600 shadow text-white active:bg-sky-700"
              >
                <LocateFixed className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-[38%] order-1 lg:order-2 space-y-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleUseCurrentLocation}
            className="w-full min-h-[44px]"
          >
            <LocateFixed className="h-4 w-4 mr-2 text-sky-600" />
            Lấy vị trí hiện tại (GPS)
          </Button>

          {gpsStatus && (
            <p className="text-xs text-slate-600 bg-white p-2 rounded border border-slate-200">
              {gpsStatus}
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Địa chỉ đầy đủ *
            </label>
            <textarea
              rows={3}
              required
              value={value.fullAddress}
              onChange={(e) =>
                onChange({
                  ...value,
                  fullAddress: e.target.value,
                  source:
                    value.latitude !== null && value.longitude !== null
                      ? value.source
                      : "MANUAL",
                })
              }
              placeholder="Nhập số nhà, tên đường, KDC, phường/xã..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Ghi chú tìm nhà (tùy chọn)
            </label>
            <input
              type="text"
              value={value.locationNotes}
              onChange={(e) =>
                onChange({ ...value, locationNotes: e.target.value })
              }
              placeholder="Ví dụ: Hẻm 2, cổng màu xanh, gần tạp hóa..."
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          {value.latitude !== null && value.longitude !== null && (
            <div className="text-xs text-slate-500">
              Tọa độ đã chọn: {value.latitude}, {value.longitude}
            </div>
          )}

          <p className="text-xs text-slate-500">
            Mẹo: Bạn có thể chạm hoặc kéo ghim trên bản đồ để đánh dấu đúng vị trí nhà.
          </p>

        </div>
      </div>
    </div>
  );
}
