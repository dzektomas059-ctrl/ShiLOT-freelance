var CACHE = 'minilit-v4'
var PRECACHE = [
  './',
  './index.html',
  './js/app.js',
  './js/ui.js',
  './js/auth.js',
  './js/config.js',
  './js/utils.js',
  './js/api.js',
  './js/chat-controller.js',
  './js/realtime.js',
  './icons/favicon.ico',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './manifest.json'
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
        keys.filter(function(k) { return k !== CACHE && k.startsWith('minilit-') }).map(function(k) { return caches.delete(k) })
      )
    }).then(function() { return self.clients.claim() })
  )
})

self.addEventListener('fetch', function(e) {
  var url = new URL(e.request.url)

  if (url.origin !== location.origin) {
    if (url.hostname.endsWith('.supabase.co')) {
      return
    }
    e.respondWith(
      caches.match(e.request).then(function(r) { return r || fetch(e.request).catch(function(){ return new Response('',{status:504}) }) })
    )
    return
  }

  if (e.request.method !== 'GET') { return }

  if (url.pathname.match(/\.(js|css|html|png|ico|svg|woff2|json)$/)) {
    e.respondWith(
      fetch(e.request).catch(function() {
        return caches.match(e.request).then(function(r) { return r || new Response('',{status:504}) })
      })
    )
    return
  }

  if (url.pathname === location.pathname.replace(/\/+$/, '') + '/' || url.pathname.match(/\/index\.html$/)) {
    e.respondWith(
      fetch(e.request).catch(function() {
        return caches.match('./index.html').then(function(r) { return r || caches.match('./') })
      })
    )
    return
  }

  e.respondWith(
    caches.match(e.request).then(function(r) { return r || fetch(e.request).catch(function(){ return new Response('',{status:504}) }) })
  )
})
