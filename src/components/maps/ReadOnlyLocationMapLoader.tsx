"use client";

import dynamic from "next/dynamic";

const ReadOnlyLocationMap = dynamic(
  () => import("@/components/maps/ReadOnlyLocationMap").then((module) => module.ReadOnlyLocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-sm text-slate-600 sm:h-80">
        Đang tải bản đồ...
      </div>
    ),
  }
);

export { ReadOnlyLocationMap };
