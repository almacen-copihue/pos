// ============================================================
//  sw.js — Service Worker del POS Copihue
//  Scope: /  (proyecto independiente en su propio repo)
//  Network-first para index.html, cache-first para assets
// ============================================================

const CACHE_STATIC = 'copihue-pos-v1';

const PRECACHE_ASSETS = [
    '/',
    '/index.html',
    '/logo-copihue.png',
    '/manifest.json',
    '/iconos-pwa/android/android-launchericon-192-192.png',
    '/iconos-pwa/android/android-launchericon-512-512.png'
];

// ─── INSTALL ──────────────────────────────────────────────
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_STATIC)
            .then(cache => cache.addAll(PRECACHE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

// ─── ACTIVATE: limpiar cachés viejos ──────────────────────
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(k => k !== CACHE_STATIC)
                    .map(k => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

// ─── FETCH ────────────────────────────────────────────────
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);

    // Nunca interceptar llamadas a la API de Apps Script
    if (url.hostname.includes('script.google.com') ||
        url.hostname.includes('googleapis.com')) {
        return;
    }

    // index.html → Network-first (siempre fresco, offline fallback)
    if (url.pathname === '/' || url.pathname === '/index.html') {
        event.respondWith(
            fetch(event.request)
                .then(response => {
                    const copy = response.clone();
                    caches.open(CACHE_STATIC).then(c => c.put(event.request, copy));
                    return response;
                })
                .catch(() => caches.match('/index.html'))
        );
        return;
    }

    // Assets estáticos → Cache-first
    if (PRECACHE_ASSETS.some(a => url.pathname === a)) {
        event.respondWith(
            caches.match(event.request)
                .then(cached => cached || fetch(event.request))
        );
        return;
    }

    // Todo lo demás → directo a la red
});
