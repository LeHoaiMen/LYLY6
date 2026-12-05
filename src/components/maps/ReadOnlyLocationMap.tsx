"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_CONFIG } from "@/lib/map-config";
import { normalizeCoordinates } from "@/lib/maps/location";

maplibregl.setWorkerUrl(MAP_CONFIG.workerUrl);

interface ReadOnlyLocationMapProps {
  latitude: number | string | null;
  longitude: number | string | null;
  label: string;
}

export function ReadOnlyLocationMap({ latitude, longitude, label }: ReadOnlyLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState(false);
  const coordinates = normalizeCoordinates(latitude, longitude);

  useEffect(() => {
    const container = containerRef.current;
    const coordinates = normalizeCoordinates(latitude, longitude);
    if (!container || !coordinates) return;

    let active = true;
    const map = new maplibregl.Map({
      container,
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
        layers: [{ id: "osm-tiles", type: "raster", source: "osm", minzoom: 0, maxzoom: 19 }],
      },
      center: [coordinates.longitude, coordinates.latitude],
      zoom: 16,
      attributionControl: { compact: true },
    });

    new maplibregl.Marker({ color: "#0284c7" })
      .setLngLat([coordinates.longitude, coordinates.latitude])
      .addTo(map);
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
    map.on("load", () => {
      if (active) setMapLoading(false);
    });
    map.on("error", () => {
      if (active) {
        setMapError(true);
        setMapLoading(false);
      }
    });

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);

    return () => {
      active = false;
      resizeObserver.disconnect();
      map.remove();
    };
  }, [latitude, longitude]);

  if (!coordinates) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 text-center text-sm text-slate-600">
        Chưa có tọa độ vị trí. Địa chỉ vẫn được lưu để nhân viên đối chiếu.
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        aria-label={`Bản đồ vị trí ${label}`}
        className="h-64 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:h-80"
      />
      {mapLoading && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-100/95 text-sm text-slate-600">
          Đang tải bản đồ...
        </div>
      )}
      {mapError && (
        <div className="absolute inset-x-3 top-3 rounded-md border border-amber-200 bg-white/95 px-3 py-2 text-xs text-amber-900 shadow-sm">
          Không tải được các ô bản đồ. Vẫn có thể dùng tọa độ và liên kết Google Maps bên dưới.
        </div>
      )}
    </div>
  );
}
