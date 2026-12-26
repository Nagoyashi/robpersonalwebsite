const CACHE = 'reisespiele-76991060d923';
const FILES = ["./","./assets/de-CWhCk-3H.js","./assets/en-D0JPGfU1.js","./assets/en-DYImqB8Y.js","./assets/es-BVMZYVbG.js","./assets/es-kW1woG5N.js","./assets/figtree-latin-ext-wght-normal-DCwSJGxG.woff2","./assets/figtree-latin-wght-normal-D_ZTVpCC.woff2","./assets/hu-C046MzW4.js","./assets/hu-DQEMS_xd.js","./assets/index-CvJehzU2.css","./assets/index-D_OullMC.js","./assets/nunito-cyrillic-wght-normal-DJDsJNs-.woff2","./assets/righteous-latin-400-normal-DIzXvQUm.woff2","./assets/righteous-latin-ext-400-normal-rbdiPHGJ.woff2","./assets/ru-DoR7cD_T.js","./assets/ru-sjTx3bMR.js","./assets/russo-one-cyrillic-400-normal-RG7kXXP2.woff2","./assets/start-CNnuxJNb.js","./icon-180.png","./icon-192.png","./icon-512.png","./manifest.webmanifest","./wortlisten.txt"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('reisespiele-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreVary: true, ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
