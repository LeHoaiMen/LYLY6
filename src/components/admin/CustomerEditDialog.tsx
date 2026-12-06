"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";

export interface EditableCustomer {
  id: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  hasAccount: boolean;
}

export function CustomerEditDialog({
  customer,
  onDone,
  onSuccess,
}: {
  customer: EditableCustomer;
  onDone?: () => void;
  onSuccess?: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState(customer.fullName);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [address, setAddress] = useState(customer.address ?? "");
  const [notes, setNotes] = useState(customer.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const phoneLocked = customer.hasAccount;

  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const payload: Record<string, string> = { fullName };
      if (phone !== (customer.phone ?? "")) payload.phone = phone;
      payload.address = address;
      payload.notes = notes;

      const response = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể cập nhật khách hàng");
      setOpen(false);
      onSuccess?.(`Đã cập nhật khách hàng ${customer.fullName}.`);
      onDone?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể cập nhật khách hàng");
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
        aria-label={`Sửa khách hàng ${customer.fullName}`}
      >
        <Pencil className="mr-1 h-4 w-4" />Sửa
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="presentation"
          onClick={() => { if (!busy) setOpen(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-customer-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="edit-customer-title" className="text-base font-semibold text-slate-900">
              Sửa khách hàng: {customer.fullName}
            </h2>
            <div className="mt-4 space-y-3">
              <label className="block text-sm text-slate-700">
                Họ tên
                <input
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
              <label className="block text-sm text-slate-700">
                Số điện thoại
                <input
                  value={phone}
                  disabled={phoneLocked}
                  onChange={(event) => setPhone(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                />
              </label>
              {phoneLocked && (
                <p className="text-xs text-slate-500">
                  Khách hàng có tài khoản đăng nhập; không đổi số điện thoại tại đây.
                </p>
              )}
              <label className="block text-sm text-slate-700">
                Địa chỉ
                <input
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
              <label className="block text-sm text-slate-700">
                Ghi chú
                <input
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  maxLength={500}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
            </div>
            {error && (
              <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
                Hủy
              </Button>
              <Button type="button" onClick={save} disabled={busy || !fullName.trim()}>
                {busy ? "Đang lưu…" : "Lưu thay đổi"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
