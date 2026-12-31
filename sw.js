/* 스트라바 분석기 웹(PWA) 서비스 워커
   - 같은 출처(정적 파일)만 캐시한다. 외부 링크(스트라바 등)는 가로채지 않는다.
   - 페이지 이동: Network-first (온라인이면 최신 index.html, 오프라인이면 캐시)
   - 정적 자원(CSS/JS/아이콘): Network-first (온라인이면 최신 파일 우선, 오프라인이면 캐시)
   - 자유게시판(board.html, board-inline.js의 구글 시트 API script.google.com / script.googleusercontent.com): API 응답은 캐시하지 않고 항상 네트워크에서 최신 글을 불러온다.
   - board-inline.js(게시판 탭 인라인 UI)는 정적 자원으로 캐시 대상에 포함한다.
   - 정적 파일을 수정해 새로 배포하면 CACHE_VERSION을 올려 주세요. */
const CACHE_VERSION = "strava-analyzer-v43";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./defaults.js",
  "./app.js",
  "./strava-oauth.js",
  "./board-inline.js",
  "./ds-community.js",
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

  // 구글 시트(Apps Script 웹 앱) 게시판 API는 캐시하지 않고 네트워크 전용으로 처리한다
  if (url.hostname === "script.google.com" || url.hostname === "script.googleusercontent.com") return;

  // 외부 출처는 가로채지 않는다 → 항상 네트워크에서 최신 데이터
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js")) return;

  // 자유게시판(board.html)·던전 슬래시 명예의 전당(hof.html)·경매장(auction.html)은 캐시하지 않는다 → 열 때마다 네트워크에서 최신 페이지·글을 불러온다
  if (url.pathname.endsWith("/board.html")) return;
  if (url.pathname.endsWith("/hof.html")) return;
  if (url.pathname.endsWith("/auction.html")) return;

  if (req.mode === "navigate") {
    const isIndex = url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (isIndex && res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => (isIndex ? caches.match("./index.html").then((r) => r || caches.match("./")) : caches.match(req)))
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
