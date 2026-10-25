"use client";

import { useEffect } from "react";

/**
 * Service worker 管理。
 * - 正式環境：註冊 /sw.js 讓 PWA 可安裝（SW 本身是網路優先，不會餵舊檔）
 * - 開發環境：不註冊，並主動移除任何殘留的 SW 與快取 —
 *   dev 的 chunk 檔名不變但內容隨時重編譯，任何快取都會造成「拿到舊 JS → 畫面崩潰」
 */
export function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => {});
      }
      return;
    }

    const secure = location.protocol === "https:" || location.hostname === "localhost";
    if (!secure) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* 註冊失敗不影響使用 */
    });
  }, []);
  return null;
}
