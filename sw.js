const prefix = 'tatics-zombie-';
const current = prefix + 'v58';
const assets = [
  './', './index.html', './app.webmanifest', './style.css', './ridge.ttf',
  './192.png', './512.png', './game.js', './bootstrap.js', './platforms/pwa/client.js',
  './src/art/humans/survivor.js',
  './src/art/index.js', './src/art/objects/house.js',
  './src/audio/ui/ui.js', './src/audio/ui/ui.json', './src/audio/ui/cursor.wav', './src/audio/ui/confirm.wav',
  './src/art/objects/vegetation.js', './src/art/objects/tall-grass.js', './src/art/objects/tall-grass.json',
  './src/art/pixels.js',
  './src/art/zombies/common.js',
  './src/audio/environment/wind/roadside.wav', './src/audio/environment/wind/pasture.wav', './src/audio/environment/wind/woodland.wav',
  './src/core/wind.js', './src/rendering/wind.js', './src/audio/environment/wind/motion.json',
  './src/audio/zombies/moans.js', './src/audio/zombies/moans.json', './src/rendering/butterflies.js',
  './src/audio/footsteps/steps.js', './src/audio/footsteps/steps.json',
  './src/audio/impact.js', './src/audio/environment/wind/wind.js', './src/audio/environment/wind/wind-processor.js', './src/audio/environment/wind/wind.json',
  './src/core/balance.json', './src/core/fatigue.js', './src/commands.js',
  './src/core/tactics.js', './src/core/enemy-phase.js', './src/core/missions.js', './src/core/meadow-ridge.js', './src/core/meadow-traps.js',
  './src/art/objects/ridge.js', './src/rendering/arrival.js',
  './src/core/library.js', './src/rendering/minimap.js', './src/saved-games.js',
  './src/core/save.js', './src/save-menu.js',
  './src/rendering/animations.js', './src/rendering/animations.json',
  './src/rendering/field.js', './src/rendering/camera.js', './src/rendering/camera.json',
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
    // Live preset tuning on localhost. Keep the installed preset for offline play.
    if (request.cache === 'no-store' && request.url.endsWith('.json')) {
      try { return await fetch(request); }
      catch { if (cached) return cached; }
    }
    return cached || fetch(request);
  })());
});
