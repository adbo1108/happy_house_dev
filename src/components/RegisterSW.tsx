"use client";

import { useEffect } from "react";

/** 註冊 service worker 讓 PWA 可安裝；只在安全環境（https / localhost）執行 */
export function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const secure = location.protocol === "https:" || location.hostname === "localhost";
    if (!secure) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* 註冊失敗不影響使用 */
    });
  }, []);
  return null;
}
