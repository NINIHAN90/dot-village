/**
 * 소소한 동네 마을 — 최소 서비스워커 (바탕화면 앱 설치용)
 *
 * ⚠️ 오프라인 캐싱을 하지 않습니다.
 *    - install: 기다리지 않고 바로 새 워커로 넘어갑니다(skipWaiting).
 *    - activate: 예전에 남아 있을 수 있는 캐시를 모두 지우고(clients.claim) 바로 맡습니다.
 *    - fetch: respondWith를 쓰지 않고 그대로 네트워크로 보냅니다(pass-through).
 *      그래서 서버에 새 버전이 올라가면 캐시에 막히지 않고 항상 최신 게임을 불러옵니다.
 *    - 게임의 ?v= 캐시 버스팅과 WebSocket(/ws) 연결은 서비스워커가 건드리지 않습니다.
 */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    (async function () {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      } catch (e) { /* 캐시를 못 지워도 그대로 진행 */ }
      try { await self.clients.claim(); } catch (e) { /* 무시 */ }
    })()
  );
});

// respondWith 없음 = 브라우저 기본 네트워크 처리 그대로 (구버전 캐시가 남지 않습니다)
self.addEventListener('fetch', function () {
  /* pass-through */
});
