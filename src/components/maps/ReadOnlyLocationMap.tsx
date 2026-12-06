"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_CONFIG } from "@/lib/map-config";
import { normalizeCoordinates } from "@/lib/maps/location";

maplibregl.setWorkerUrl(MAP_CONFIG.workerUrl);

export interface ReadOnlyMapMarker {
  latitude: number;
  longitude: number;
  label: string;
  color?: string;
}

interface ReadOnlyLocationMapProps {
  latitude?: number | string | null;
  longitude?: number | string | null;
  label?: string;
  markers?: ReadOnlyMapMarker[];
}

function createMarkerElement(marker: ReadOnlyMapMarker): HTMLDivElement {
  const element = document.createElement("div");
  const color = marker.color ?? "#2563EB";
  element.style.cssText = [
    "display:flex",
    "align-items:center",
    "gap:4px",
    "background:#ffffff",
    `border:2px solid ${color}`,
    `color:${color}`,
    "border-radius:9999px",
    "padding:2px 8px",
    "font-size:11px",
    "font-weight:700",
    "line-height:18px",
    "white-space:nowrap",
    "box-shadow:0 1px 5px rgba(15,23,42,0.22)",
  ].join(";");
  element.textContent = marker.label;
  return element;
}

export function ReadOnlyLocationMap({
  latitude,
  longitude,
  label = "vị trí",
  markers,
}: ReadOnlyLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState(false);

  const points = useMemo(() => {
    if (markers && markers.length > 0) return markers;
    const coordinates = normalizeCoordinates(latitude, longitude);
    return coordinates
      ? [{ ...coordinates, label, color: "#2563EB" as const }]
      : [];
  }, [markers, latitude, longitude, label]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || points.length === 0) return;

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
      center: [points[0].longitude, points[0].latitude],
      zoom: points.length === 1 ? 16 : 15,
      attributionControl: { compact: true },
    });

    points.forEach((point) => {
      new maplibregl.Marker({ element: createMarkerElement(point) })
        .setLngLat([point.longitude, point.latitude])
        .addTo(map);
    });

    if (points.length > 1) {
      const bounds = points.reduce(
        (current, point) => current.extend([point.longitude, point.latitude]),
        new maplibregl.LngLatBounds([points[0].longitude, points[0].latitude], [points[0].longitude, points[0].latitude])
      );
      map.fitBounds(bounds, { padding: 56, maxZoom: 16 });
    }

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
  }, [points]);

  if (points.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 text-center text-sm text-slate-600">
        Chưa có tọa độ hợp lệ. Địa chỉ vẫn được giữ lại để nhân viên đối chiếu.
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        aria-label={`Bản đồ ${label}`}
        className="h-64 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:h-80"
      />
      {mapLoading && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-100/95 text-sm text-slate-600">
          Đang tải bản đồ...
        </div>
      )}
      {mapError && (
        <div className="absolute inset-x-3 top-3 rounded-md border border-amber-200 bg-white/95 px-3 py-2 text-xs text-amber-900 shadow-sm">
          Không tải được các ô bản đồ. Vẫn có thể dùng địa chỉ và liên kết Google Maps bên dưới.
        </div>
      )}
    </div>
  );
}
