const prefix = 'tatics-zombie-';
const current = prefix + 'v12';
const assets = [
  './', './index.html', './app.webmanifest', './style.css', './ridge.ttf',
  './192.png', './512.png', './game.js', './bootstrap.js', './platforms/pwa/client.js',
  './src/art/humans/survivor.js',
  './src/art/index.js',
  './src/art/objects/vegetation.js',
  './src/art/pixels.js',
  './src/art/zombies/common.js',
  './src/audio/impact.js',
  './src/core/tactics.js',
  './src/rendering/field.js',
  './src/rendering/opening.js',
  './src/rendering/valley.js',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(current);
    await cache.addAll(assets.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const migration = keys.includes(prefix + 'v1');
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== current).map(k => caches.delete(k)));
    await self.clients.claim();
    // The first release only showed the title and had no update listener.
    if (migration) {
      const windows = await self.clients.matchAll({type: 'window'});
      // Let activation finish before the navigation requests reach this worker.
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope)) client.navigate(client.url).catch(() => {});
      }
    }
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(current);
    const cached = await cache.match(request, { ignoreSearch: true });
    return cached || fetch(request);
  })());
});
