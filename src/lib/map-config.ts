export const MAP_CONFIG = {
  // MapLibre v6 resolves its worker relative to the bundle chunk, which Turbopack
  // does not emit. The worker is copied to public/maplibre so it is served as-is.
  workerUrl: "/maplibre/maplibre-gl-worker.mjs",
  tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: "© OpenStreetMap contributors",
  defaultCenter: [105.768, 10.008] as [number, number], // KDC Hậu Thạnh Mỹ, Cái Răng, Cần Thơ
  defaultZoom: 15,
};
