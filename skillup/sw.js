/* Офлайн-режим SkillUp.

   Стратегия «сеть сначала, кеш как запасной»:
     • есть сеть  → всегда отдаём СВЕЖИЕ файлы (и обновляем кеш),
       иначе после первого запуска приложение навсегда осталось бы
       на старой версии — кеш-первым тут не годится;
     • нет сети   → отдаём кеш, приложение открывается как раньше.

   Номер версии поднимаем при каждом изменении списка файлов —
   так браузеры переустанавливают кеш. */

const CACHE = 'skillup-v18';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './ui-icons.svg',
  './themes.js',
  './content.js',
  './store.js',
  './app.js',
  './cloud.js',
  './map.js',
  './onboarding.js',
  './study.js',
  './games.js',
  './arcade.js',
  './sketch.js',
  './sketch-model.json',
  './spatial.js',
  './profile.js',
  './word-list.js',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable.png',
  './qr.html',
  './qr.png',
];
const PATHS = new Set(FILES.map((file) => new URL(file, self.registration.scope).pathname));

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('skillup-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || !PATHS.has(url.pathname)) return;
  url.search = '';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(e.request, { cache: 'no-cache' });
      if (response.ok && !response.redirected) {
        await cache.put(url.href, response.clone()).catch(() => {});
      }
      if (response.ok || response.status < 500) return response;
      return await cache.match(url.href) || response;
    } catch {
      return await cache.match(url.href) || Response.error();
    }
  })());
});
