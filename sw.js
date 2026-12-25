/* 스트라바 분석기 웹(PWA) 서비스 워커
   - 같은 출처(정적 파일)만 캐시한다. 외부 링크(스트라바 등)는 가로채지 않는다.
   - 페이지 이동: Network-first (온라인이면 최신 index.html, 오프라인이면 캐시)
   - 정적 자원(CSS/JS/아이콘): Stale-while-revalidate (캐시 먼저 응답 후 백그라운드 갱신)
   - 정적 파일을 수정해 새로 배포하면 CACHE_VERSION을 올려 주세요. */
const CACHE_VERSION = "strava-analyzer-v6";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./defaults.js",
  "./app.js",
  "./strava-oauth.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
