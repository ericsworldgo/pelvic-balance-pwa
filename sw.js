const CACHE_NAME = 'pelvic-balance-pwa-v12';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './images/micro-reset.webp',
  './images/cat-cow.webp',
  './images/hip-flexor-stretch.webp',
  './images/seated-hip-mobility.webp',
  './images/pri-90-90-hip-lift.webp',
  './images/dead-bug.webp',
  './images/bird-dog.webp',
  './images/cook-hip-lift.webp',
  './images/clamshell.webp',
  './images/rkc-plank.webp',
  './images/hip-hinge.webp',
  './images/childs-pose.webp',
  './images/pelvic-tilt.webp',
  './images/lower-trunk-rotation.webp',
  './images/knee-to-chest.webp',
  './images/single-knee-hip-release.webp',
  './images/figure-4-stretch.webp',
  './images/bed-glute-bridge.webp',
  './images/diaphragmatic-breathing.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Only cache same-origin app shell assets; let YouTube / fonts go to network
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      });
    })
  );
});
