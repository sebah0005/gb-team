// GB Team · service worker
// Guarda la "carcasa" de la app para que abra rápido e incluso sin conexión.
// Los datos siempre vienen de Supabase (no se guardan aquí).
const CACHE = 'gbteam-v10';
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/favicon.svg',
  './css/app.css', './js/01-iconos.js', './js/02-arte.js', './js/03-datos.js', './js/04-vistas.js', './js/05-marco.js', './js/06-supabase.js', './js/07-ventanas-avisos.js', './js/08-sesiones-claude.js', './js/09-pizarron.js', './js/10-acciones.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Archivos propios: primero la red (para recibir siempre la última versión) y, sin conexión, la copia.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});

// Avisos con la app cerrada (los envía la función avisos-push de Supabase).
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'GB Team', {
    body: String(d.body || '').slice(0, 180),
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    tag: d.tag || undefined, renotify: !!d.tag,
    data: { url: d.url || './' },
  }));
});

// Al tocar un aviso, abre la app en la sección correspondiente.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope)) { c.focus(); c.navigate(target).catch(() => {}); return; }
    }
    return self.clients.openWindow(target);
  }));
});
