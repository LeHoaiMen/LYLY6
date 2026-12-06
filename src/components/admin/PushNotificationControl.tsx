"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BellOff, BellRing, Send } from "lucide-react";

type PushStatus = "loading" | "off" | "on" | "denied" | "unsupported" | "error";

const STATUS_TEXT: Record<PushStatus, string> = {
  loading: "Đang kiểm tra",
  off: "Đang tắt",
  on: "Đang bật",
  denied: "Bị chặn",
  unsupported: "Không hỗ trợ",
  error: "Lỗi",
};

export function PushNotificationControl() {
  const [status, setStatus] = useState<PushStatus>("loading");
  const [message, setMessage] = useState("");
  const [devices, setDevices] = useState(0);
  const subscriptionRef = useRef<PushSubscription | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/push/subscriptions");
      if (!response.ok) throw new Error("Không tải được thiết bị");
      const data = await response.json();
      setDevices((data.subscriptions ?? []).filter((s: { isActive: boolean }) => s.isActive).length);
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      subscriptionRef.current = subscription;
      setStatus(
        subscription
          ? "on"
          : Notification.permission === "denied"
            ? "denied"
            : "off"
      );
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (
      typeof Notification === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      void Promise.resolve().then(() => setStatus("unsupported"));
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => setStatus("error"));
    void Promise.resolve().then(() => void refresh());
  }, [refresh]);

  async function enable() {
    setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        setMessage("Bạn đã từ chối quyền thông báo.");
        return;
      }
      const keyResponse = await fetch("/api/admin/push/public-key");
      const keyData = await keyResponse.json();
      if (!keyResponse.ok) throw new Error(keyData.error ?? "Chưa cấu hình thông báo đẩy");

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyData.publicKey,
      });
      const json = subscription.toJSON();
      if (!json.keys?.p256dh || !json.keys?.auth) throw new Error("Đăng ký thiếu khóa mã hóa");

      const response = await fetch("/api/admin/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
          deviceLabel: navigator.platform || "Thiết bị này",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể đăng ký thiết bị");
      subscriptionRef.current = subscription;
      setStatus("on");
      setMessage("Đã bật thông báo đơn hàng.");
      await refresh();
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Không thể bật thông báo");
    }
  }

  async function disable() {
    setMessage("");
    try {
      const subscription = subscriptionRef.current;
      if (subscription) {
        await fetch("/api/admin/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => undefined);
        await subscription.unsubscribe().catch(() => undefined);
      }
      subscriptionRef.current = null;
      setStatus("off");
      setMessage("Đã tắt thông báo trên thiết bị này.");
      await refresh();
    } catch {
      setStatus("error");
      setMessage("Không thể tắt thông báo");
    }
  }

  async function test() {
    setMessage("");
    try {
      const response = await fetch("/api/admin/push/test", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không gửi được thông báo thử");
      setMessage(`Đã gửi thử tới ${data.sent} thiết bị.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không gửi được thông báo thử");
    }
  }

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={status === "on" ? disable : enable}
        aria-label={status === "on" ? "Tắt thông báo đẩy" : "Bật thông báo đẩy"}
        title={`Thông báo đẩy: ${STATUS_TEXT[status]}${devices > 0 ? ` (${devices} thiết bị)` : ""}`}
        className={`flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium ${
          status === "on"
            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
        }`}
      >
        {status === "on" ? <BellRing className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        <span className="hidden sm:inline">{STATUS_TEXT[status]}</span>
      </button>
      <button
        type="button"
        onClick={test}
        aria-label="Gửi thông báo đẩy thử"
        title="Gửi thông báo thử"
        className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100"
      >
        <Send className="h-4 w-4" />
      </button>
      {message && <span role="status" className="sr-only">{message}</span>}
    </div>
  );
}
