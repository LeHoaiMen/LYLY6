"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RotateCcw, Trash2 } from "lucide-react";

/** Nút xóa mềm / khôi phục dùng chung cho đơn hàng và khách hàng. */
export function ArchiveButton({
  kind,
  id,
  label,
  archived,
  onDone,
  onSuccess,
}: {
  kind: "orders" | "customers";
  id: string;
  label: string;
  archived: boolean;
  onDone?: () => void;
  onSuccess?: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/public/capabilities")
      .then((r) => r.json())
      .then((d) => { if (active) setReady(d.softDeleteReady === true); })
      .catch(() => { if (active) setReady(false); });
    return () => { active = false; };
  }, []);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/${kind}/${id}/${archived ? "restore" : "archive"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            note: archived
              ? "Khôi phục từ giao diện quản trị"
              : "Lưu trữ từ giao diện quản trị",
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Thao tác không thành công");
      setOpen(false);
      onSuccess?.(
        archived ? `Đã khôi phục ${label}.` : `Đã lưu trữ ${label}.`
      );
      onDone?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Thao tác không thành công");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={(event) => {
          event.stopPropagation();
          setError("");
          setOpen(true);
        }}
        disabled={ready === false}
        title={ready === false ? "Cần áp dụng migration lưu trữ trước khi dùng" : undefined}
        aria-label={archived ? `Khôi phục ${label}` : `Xóa ${label}`}
        className={archived ? "text-emerald-700" : "text-red-600 hover:text-red-700"}
      >
        {archived ? (
          <><RotateCcw className="mr-1 h-4 w-4" />Khôi phục</>
        ) : (
          <><Trash2 className="mr-1 h-4 w-4" />Xóa</>
        )}
      </Button>
      <ConfirmDialog
        open={open}
        danger={!archived}
        busy={busy}
        error={error}
        title={archived ? "Khôi phục bản ghi" : "Xác nhận xóa"}
        description={
          archived
            ? `Khôi phục “${label}” để bản ghi xuất hiện lại trong danh sách và thống kê. Dữ liệu tài chính không bị thay đổi.`
            : `Bạn sắp lưu trữ “${label}”. Dữ liệu và lịch sử liên quan vẫn được giữ lại; thao tác chỉ hoàn tất khi database đã sẵn sàng.`
        }
        confirmLabel={archived ? "Khôi phục" : "Xác nhận xóa"}
        onConfirm={confirm}
        onCancel={() => { if (!busy) setOpen(false); }}
      />
    </>
  );
}
