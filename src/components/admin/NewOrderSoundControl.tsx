"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, BellOff, ShoppingBag, Volume2, X } from "lucide-react";
import { formatOrderPlacedAt } from "@/lib/format";

const SOUND_URL = "/sounds/new-order.mp3";
const POLL_INTERVAL_MS = 15_000;
const AUTO_CLOSE_MS = 10_000;
const ENABLED_STORAGE_KEY = "lyly6.newOrderSound.enabled";
const SEEN_STORAGE_KEY = "lyly6.newOrderSound.seenIds";

interface OrderNotice {
  id: string;
  orderCode: string;
  customerName: string;
  createdAt: string;
}

/**
 * Một polling duy nhất cho khu vực Admin: phát âm thanh và xếp hàng banner
 * khi có đơn mới. Không tạo realtime/polling thứ hai, không đụng API tạo đơn.
 */
export function NewOrderSoundControl({
  canViewCustomer = false,
}: {
  canViewCustomer?: boolean;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");
  const [notices, setNotices] = useState<OrderNotice[]>([]);
  const [paused, setPaused] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const enabledRef = useRef(false);
  const seenRef = useRef<Set<string>>(new Set());
  const playingRef = useRef(false);
  const firstPollRef = useRef(true);

  const active = notices[0] ?? null;
  const activeId = active?.id;

  const playSound = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || playingRef.current) return;
    playingRef.current = true;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      /* audio chưa sẵn sàng */
    }
    const promise = audio.play();
    if (promise) {
      promise.catch(() => {
        playingRef.current = false;
        setError("Trình duyệt chặn phát âm thanh. Vui lòng bấm 'Nghe thử' để kích hoạt.");
      });
    }
  }, []);

  const persistSeen = useCallback(() => {
    try {
      sessionStorage.setItem(
        SEEN_STORAGE_KEY,
        JSON.stringify(Array.from(seenRef.current).slice(-500))
      );
    } catch {
      /* sessionStorage có thể bị chặn */
    }
  }, []);

  const poll = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      const orders: OrderNotice[] = (data.orders ?? []).map(
        (order: {
          id: string;
          orderCode: string;
          createdAt: string;
          customer?: { fullName?: string | null } | null;
        }) => ({
          id: order.id,
          orderCode: order.orderCode,
          customerName: order.customer?.fullName ?? "",
          createdAt: order.createdAt,
        })
      );

      // Lần đầu (kể cả sau reload/chuyển trang) chỉ đánh dấu đơn hiện có.
      if (firstPollRef.current) {
        orders.forEach((order) => seenRef.current.add(order.id));
        firstPollRef.current = false;
        persistSeen();
        return;
      }

      const fresh = orders.filter((order) => !seenRef.current.has(order.id));
      orders.forEach((order) => seenRef.current.add(order.id));
      persistSeen();
      if (fresh.length === 0) return;

      setNotices((current) => {
        const queuedIds = new Set(current.map((notice) => notice.id));
        return [...current, ...fresh.filter((order) => !queuedIds.has(order.id))];
      });
      // Một lần âm thanh cho toàn bộ lô đơn mới, không phát trùng.
      if (enabledRef.current) playSound();
    } catch {
      /* polling thất bại thì bỏ qua, không ảnh hưởng trang */
    }
  }, [persistSeen, playSound]);

  useEffect(() => {
    try {
      enabledRef.current = localStorage.getItem(ENABLED_STORAGE_KEY) === "1";
      setEnabled(enabledRef.current);
      const seen: unknown = JSON.parse(sessionStorage.getItem(SEEN_STORAGE_KEY) ?? "[]");
      if (Array.isArray(seen)) {
        seenRef.current = new Set(seen.filter((id): id is string => typeof id === "string"));
      }
    } catch {
      /* bỏ qua storage lỗi */
    }

    const audio = new Audio(SOUND_URL);
    audio.preload = "auto";
    const onEnded = () => { playingRef.current = false; };
    const onError = () => {
      playingRef.current = false;
      setError("Không tải được âm thanh thông báo.");
    };
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audioRef.current = audio;

    void poll();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.pause();
      audioRef.current = null;
    };
  }, [poll]);

  useEffect(() => {
    if (!activeId || paused) return;
    const timer = window.setTimeout(() => {
      setNotices((current) => current.slice(1));
    }, AUTO_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [activeId, paused]);

  function dismissActive() {
    setPaused(false);
    setNotices((current) => current.slice(1));
  }

  function viewOrder() {
    if (!active) return;
    const target = `/admin/orders/${active.id}`;
    dismissActive();
    router.push(target);
  }

  function toggle() {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    setError("");
    try {
      localStorage.setItem(ENABLED_STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* bỏ qua storage lỗi */
    }
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={enabled}
          aria-label={enabled ? "Tắt âm thanh thông báo đơn mới" : "Bật âm thanh thông báo đơn mới"}
          title={enabled ? "Âm thanh đang bật" : "Âm thanh đang tắt"}
          className={`flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium ${
            enabled
              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          {enabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          <span className="hidden sm:inline">{enabled ? "Đang bật" : "Đang tắt"}</span>
        </button>
        <button
          type="button"
          onClick={playSound}
          aria-label="Nghe thử âm thanh thông báo"
          title="Nghe thử âm thanh"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100"
        >
          <Volume2 className="h-4 w-4" />
        </button>
        {error && <span role="status" className="sr-only">{error}</span>}
      </div>

      {active && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-3 sm:px-4 sm:pt-4">
          <div
            role="alert"
            aria-live="assertive"
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            className="new-order-banner pointer-events-auto w-full max-w-2xl rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-slate-950 via-slate-900 to-sky-950 p-4 text-white shadow-2xl sm:p-5"
          >
            <div className="flex items-start gap-3 sm:gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-lg sm:h-14 sm:w-14">
                <ShoppingBag className="h-6 w-6 sm:h-7 sm:w-7" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold tracking-widest text-amber-300 sm:text-xs">
                  LY LY SHOP • VỪA NHẬN ĐƠN
                </p>
                <h2 className="mt-1 text-xl font-black leading-tight text-white sm:text-2xl">
                  CÓ ĐƠN HÀNG MỚI!
                </h2>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-200 sm:text-base">
                  <span>
                    <span className="text-slate-400">Mã đơn:</span>{" "}
                    <strong className="text-amber-300">{active.orderCode}</strong>
                  </span>
                  {canViewCustomer && (
                    <span>
                      <span className="text-slate-400">Khách:</span>{" "}
                      <strong>{active.customerName || "Khách vãng lai"}</strong>
                    </span>
                  )}
                  <span>
                    <span className="text-slate-400">Lúc:</span>{" "}
                    {formatOrderPlacedAt(active.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissActive}
                aria-label="Đóng thông báo đơn mới"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={viewOrder}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 sm:w-auto sm:flex-none sm:text-base"
              >
                XEM ĐƠN HÀNG NGAY <ArrowRight className="h-5 w-5" />
              </button>
              {notices.length > 1 && (
                <span className="text-xs font-medium text-amber-200">
                  +{notices.length - 1} đơn khác trong hàng đợi
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
