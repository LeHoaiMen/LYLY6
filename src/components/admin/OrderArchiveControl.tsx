"use client";

import { useRouter } from "next/navigation";
import { ArchiveButton } from "@/components/admin/ArchiveButton";

export function OrderArchiveControl({
  orderId,
  orderCode,
  deletedAt,
}: {
  orderId: string;
  orderCode: string;
  deletedAt: Date | null;
}) {
  const router = useRouter();
  return (
    <ArchiveButton
      kind="orders"
      id={orderId}
      label={`đơn ${orderCode}`}
      archived={Boolean(deletedAt)}
      onDone={() => router.refresh()}
    />
  );
}
