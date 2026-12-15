// Momentum service worker — offline-first cache of the app shell.
const CACHE = 'charaivati-v33';
const SHELL = ['index.html', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // Network-first for the app shell (page navigations) so a new deploy shows up
  // on the next open without a cache-version bump. Falls back to cache offline.
  const isNav = req.mode === 'navigate' || req.destination === 'document';
  if (isNav) {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('index.html', copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('index.html').then(hit => hit || caches.match(req)))
    );
    return;
  }

  // Cache-first for everything else (fonts, icons, manifest) — tiny and stable.
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('index.html')))
  );
});

// Clicking a reminder / focus notification brings the open app forward, or opens it on the Work tab.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      const tag = e.notification.tag || '';
      for (const c of cs) { if ('focus' in c) { c.postMessage({ tag }); return c.focus(); } }
      return self.clients.openWindow(tag === 'nudge-evening' ? './#evening' : './#work');
    })
  );
});
