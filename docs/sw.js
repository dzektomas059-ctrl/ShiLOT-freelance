/*
 * ShiLOT Service Worker
 * v5 — network-first с `cache: 'reload'` для JS/CSS/HTML (обходит HTTP-кеш браузера),
 *      cache-first для картинок/шрифтов/иконок.
 * PRECACHE использует .min.js файлы, соответствующие подключениям в index.html.
 */
var CACHE = 'shilot-v10'
var PRECACHE = [
  './',
  './index.html?v=v8-2026-07-17',
  './icons/favicon.png?v=2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './manifest.json',
  './css/styles.css',
  './js/app.min.js?v=v8-2026-07-17',
  './js/config.min.js?v=v8-2026-07-17',
  './js/utils.min.js?v=v8-2026-07-17',
  './js/api.min.js?v=v8-2026-07-17',
  './js/auth.min.js?v=v8-2026-07-17',
  './js/chat-controller.min.js?v=v8-2026-07-17',
  './js/realtime.min.js?v=v8-2026-07-17',
  './js/ui.min.js?v=v8-2026-07-17',
]

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE).then(function(cache) {
      return Promise.allSettled(
        PRECACHE.map(function(url) {
          return cache.add(url).catch(function() {})
        })
      )
    }).then(function() { return self.skipWaiting() })
  )
})

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE && k.startsWith('shilot-') }).map(function(k) { return caches.delete(k) })
      )
    }).then(function() { return self.clients.claim() })
  )
})

// Позволяет странице форсировать активацию нового SW сразу (см. index.html)
self.addEventListener('message', function(e) {
  if (e && e.data === 'SKIP_WAITING') { self.skipWaiting() }
})

function networkFirst(request) {
  return fetch(request, { cache: 'reload' }).then(function(resp) {
    if (resp && resp.ok) {
      var clone = resp.clone()
      caches.open(CACHE).then(function(c) { try { c.put(request, clone) } catch(_){} })
    }
    return resp
  }).catch(function() {
    return caches.match(request).then(function(r) { return r || new Response('', { status: 504 }) })
  })
}

function cacheFirst(request) {
  return caches.match(request).then(function(r) {
    return r || fetch(request).then(function(resp) {
      if (resp && resp.ok) {
        var clone = resp.clone()
        caches.open(CACHE).then(function(c) { try { c.put(request, clone) } catch(_){} })
      }
      return resp
    }).catch(function(){ return new Response('', { status: 504 }) })
  })
}

self.addEventListener('fetch', function(e) {
  var url = new URL(e.request.url)

  // Не трогаем запросы к Supabase / сторонним API
  if (url.origin !== location.origin) {
    if (url.hostname.endsWith('.supabase.co')) {
      return
    }
    // Пропускаем Google Fonts — CSP всё ещё может блокировать fetch из SW
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
      return
    }
    e.respondWith(cacheFirst(e.request))
    return
  }

  if (e.request.method !== 'GET') { return }

  // JS/CSS/HTML/JSON — network-first (свежий код важнее оффлайна)
  if (url.pathname.match(/\.(js|css|html|json)$/) || url.pathname.endsWith('/') || url.pathname.match(/\/index\.html$/)) {
    e.respondWith(networkFirst(e.request))
    return
  }

  // Картинки/шрифты/иконки — cache-first
  if (url.pathname.match(/\.(png|ico|svg|webp|jpg|jpeg|gif|woff2|woff|ttf)$/)) {
    e.respondWith(cacheFirst(e.request))
    return
  }

  // Остальное — сеть с фоллбэком на кэш
  e.respondWith(networkFirst(e.request))
})

self.addEventListener('push', function(event) {
  let data = { title: 'ShiLOT', body: 'Новое уведомление!' };
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'ShiLOT', body: event.data.text() };
    }
  }

  const options = {
    body: data.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/favicon.png?v=2',
    data: data.link || '/'
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    clients.openWindow(event.notification.data)
  );
});
