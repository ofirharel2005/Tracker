// שירות רקע של האפליקציה: משאיר את האפליקציה תמיד עדכנית, גם כשהיא סגורה (כש-Chrome מאפשר)
var CACHE = 'tracker-app';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

// תמונות (פוסטרים, תמונות שחקנים): נשמרות בטלפון כדי שיופיעו גם בלי אינטרנט
var IMG = 'tracker-img', IMG_MAX = 700;
var IMG_HOSTS = /^(image\.tmdb\.org|m\.media-amazon\.com|i\.ytimg\.com)$/;
function imgRequest(e, req) {
  e.respondWith(caches.open(IMG).then(function (c) {
    return c.match(req.url).then(function (hit) {
      if (hit) return hit;
      return fetch(req.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) {
        if (r && r.ok) {
          c.put(req.url, r.clone());
          if (Math.random() < 0.05) c.keys().then(function (k) { if (k.length > IMG_MAX) k.slice(0, k.length - IMG_MAX).forEach(function (x) { c.delete(x); }); });
        }
        return r;
      }).catch(function () { return fetch(req).catch(function () { return Response.error(); }); });
    });
  }));
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  try { if (req.method === 'GET' && IMG_HOSTS.test(new URL(req.url).hostname)) { imgRequest(e, req); return; } } catch (x) { /* ממשיכים */ }
  if (req.mode !== 'navigate') return;
  if (/[?&]v=\d/.test(req.url)) {   // רענון אחרי גרסה חדשה: תמיד מהרשת
    e.respondWith(fetch(req.url, { cache: 'reload', credentials: 'same-origin' }).then(function (r) {
      if (r && r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ch) { ch.put('./', c); }); }
      return r;
    }).catch(function () { return caches.match('./').then(function (m) { return m || Response.error(); }); }));
    return;
  }
  // קודם מנסים את הגרסה העדכנית מהרשת (עד 1.5 שניות), ואם הרשת איטית או אין אינטרנט, פותחים מיד את העותק השמור
  var net = fetch(new URL('./', self.registration.scope).href, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
    if (r && r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ch) { ch.put('./', c); }); }
    return r;
  });
  e.waitUntil(net.catch(function () { /* אין אינטרנט */ }));
  var slow = new Promise(function (ok) { setTimeout(function () { ok(null); }, 1500); });
  e.respondWith(Promise.race([net.catch(function () { return null; }), slow]).then(function (r) {
    if (r && r.ok) return r;
    return caches.match('./').then(function (m) { return m || net; });
  }));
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
