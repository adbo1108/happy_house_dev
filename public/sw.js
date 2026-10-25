/*
 * 最小 service worker：目的只有「讓 PWA 可安裝」。
 * 策略：網路優先，快取只在離線時當備援 —— 永遠不會把過期的 JS 餵給頁面。
 * 頁面與資料一律不經手。
 *
 * v2：v1 曾對 /_next/static 採快取優先，在開發模式會餵舊 chunk 造成崩潰；
 *     啟用時清掉所有舊快取。
 */
const CACHE = "hh-static-v2";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isStatic = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
  if (!isStatic) return;

  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(request).then((hit) => hit || Response.error())),
  );
});
