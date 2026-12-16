// V3 shares a GitHub Pages origin with earlier games. Keep caches separate.
const PREFIX = 'water-town-v3-';
const VERSION = PREFIX + '3';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/app.css', './css/garden.css',
  './vendor/three.module.min.js', './vendor/RoundedBoxGeometry.js', './vendor/animate.min.css', './vendor/yuji.woff',
  './js/main.js', './js/app.js', './js/loader.js', './js/data.js', './js/realmdata.js', './js/i18n.js',
  './js/game.js', './js/models.js', './js/scene.js', './js/ui.js', './js/icons.js', './js/sound.js',
  './js/garden/botany.js', './js/garden/reef.js', './js/garden/details.js', './js/garden/architecture.js', './js/garden/geometry.js', './js/garden/island.js', './js/garden/lake.js',
  './js/garden/cache.js', './js/garden/ink.js', './js/garden/plants.js', './js/garden/life.js', './js/garden/spring.js', './js/garden/foreground.js',
  './icons/icon.svg', './icons/icon-thirsty.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    return fetch(req);
  }));
});
