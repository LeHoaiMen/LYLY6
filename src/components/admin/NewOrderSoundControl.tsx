"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, Volume2 } from "lucide-react";

const SOUND_URL = "/sounds/new-order.mp3";
const POLL_INTERVAL_MS = 15_000;
const ENABLED_STORAGE_KEY = "lyly6.newOrderSound.enabled";
const SEEN_STORAGE_KEY = "lyly6.newOrderSound.seenIds";

/**
 * Phát âm thanh khi có đơn MỚI xuất hiện trong danh sách Admin.
 * Dùng polling API có sẵn; không tạo realtime mới, không đụng database.
 */
export function NewOrderSoundControl() {
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const enabledRef = useRef(false);
  const seenRef = useRef<Set<string>>(new Set());
  const playingRef = useRef(false);
  const firstPollRef = useRef(true);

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
      const ids: string[] = (data.orders ?? []).map((order: { id: string }) => order.id);

      // Lần đầu (kể cả sau khi tải lại) chỉ đánh dấu các đơn hiện có, KHÔNG phát.
      if (firstPollRef.current) {
        ids.forEach((id) => seenRef.current.add(id));
        firstPollRef.current = false;
        persistSeen();
        return;
      }

      const newIds = ids.filter((id) => !seenRef.current.has(id));
      ids.forEach((id) => seenRef.current.add(id));
      persistSeen();
      if (newIds.length > 0 && enabledRef.current) playSound();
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
  );
}
