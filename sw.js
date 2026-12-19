// שירות רקע של האפליקציה: משאיר את האפליקציה תמיד עדכנית, גם כשהיא סגורה (כש-Chrome מאפשר)
var CACHE = 'tracker-app';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

// פתיחה רגילה: תמיד מהרשת (עם בדיקת גרסה), ורק אם אין אינטרנט, מעותק שמור
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.mode !== 'navigate') return;
  e.respondWith(
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
      if (r && r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ch) { ch.put('./', c); }); }
      return r;
    }).catch(function () {
      return caches.match('./').then(function (m) { return m || Response.error(); });
    })
  );
});

// עדכון תקופתי ברקע: מביא את הגרסה האחרונה של האפליקציה לפני שפותחים אותה
self.addEventListener('periodicsync', function (e) {
  if (e.tag !== 'refresh') return;
  e.waitUntil(
    fetch('./', { cache: 'reload', credentials: 'same-origin' }).then(function (r) {
      if (r && r.ok) return caches.open(CACHE).then(function (ch) { return ch.put('./', r.clone()); });
    }).catch(function () { /* אין אינטרנט */ })
  );
});
