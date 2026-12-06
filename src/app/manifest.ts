import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ly Ly 6 – Dịch vụ Giặt Sấy",
    short_name: "Ly Ly 6",
    description: "Đặt lịch giặt sấy và theo dõi đơn hàng tại Ly Ly 6, Cần Thơ.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#2563EB",
    lang: "vi",
    icons: [
      {
        src: "/brand/lyly6-logo.jpg",
        sizes: "any",
        type: "image/jpeg",
        purpose: "any",
      },
    ],
  };
}
