var CACHE = 'minilit-v1';
var PRECACHE = [
  '/',
  '/index.html',
  '/js/app.js',
  '/js/ui.js',
  '/js/auth.js',
  '/js/config.js',
  '/js/utils.js',
  '/js/api.js',
  '/icons/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/manifest.json'
];

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE).then(function(cache) {
      return cache.addAll(PRECACHE);
    }).then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE; }).map(function(k) { return caches.delete(k); })
      );
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e) {
  var url = new URL(e.request.url);

  if (url.origin === location.origin) {
    if (url.pathname.match(/\.(js|css|png|ico|svg|woff2|json)$/)) {
      e.respondWith(
        caches.match(e.request).then(function(r) { return r || fetch(e.request); })
      );
      return;
    }
    if (url.pathname === '/' || url.pathname === '/index.html') {
      e.respondWith(
        fetch(e.request).catch(function() { return caches.match('/index.html'); })
      );
      return;
    }
  }

  if (url.hostname.endsWith('.supabase.co') && url.pathname.match(/\.(png|jpg|jpeg|webp|gif)$/)) {
    e.respondWith(
      caches.open(CACHE).then(function(cache) {
        return cache.match(e.request).then(function(r) {
          return r || fetch(e.request).then(function(res) {
            if (res.ok) cache.put(e.request, res.clone());
            return res;
          });
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(function(r) { return r || fetch(e.request); })
  );
});
