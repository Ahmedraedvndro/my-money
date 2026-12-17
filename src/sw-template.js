// Service worker: keeps a copy of the app's files on the phone so it opens fast
// and works with no internet. Your money data is NOT handled here; Firestore keeps
// its own offline copy. Built by vite.config.js, which fills in VERSION and FILES.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = 'my-money-' + VERSION;
// The app's scripts are requested in "cors" mode, so the server's Vary header
// would stop them matching the saved copies. The files never differ, so ignore it.
const MATCH = { ignoreVary: true };

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('my-money-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  // Only this site's own files. Firebase sign-in pages (/__/) and anything on
  // other sites (Google, Firebase servers) always go to the network.
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;

  // Opening the app: answer from the saved copy at once (fast, works offline).
  // A new version is picked up the next time the app opens after an update.
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('/index.html', MATCH).then(r => r || fetch(req)));
    return;
  }
  event.respondWith(caches.match(req, MATCH).then(r => r || fetch(req)));
});
