const CACHE = 'reisespiele-9dcff06d6c92';
const FILES = ["./","./assets/Online-CTim-kGK.js","./assets/OnlineProfile-DGFfiEGt.js","./assets/comfortaa-cyrillic-700-normal-JYapvXIo.woff2","./assets/comfortaa-latin-ext-700-normal-YlgQNnFf.woff2","./assets/de-CWhCk-3H.js","./assets/en-D5jxXNZJ.js","./assets/en-DYImqB8Y.js","./assets/es-BRDWMGpY.js","./assets/es-BVMZYVbG.js","./assets/figtree-latin-ext-wght-normal-DCwSJGxG.woff2","./assets/figtree-latin-wght-normal-D_ZTVpCC.woff2","./assets/fr-Bh5hhqHI.js","./assets/fr-D78oWs5r.js","./assets/fredoka-latin-600-normal-BEd2Q0bz.woff2","./assets/hu-C046MzW4.js","./assets/hu-Dn-Ggh-8.js","./assets/index-BC72QI-s.css","./assets/index-DHCjSZ6q.js","./assets/module-CRI8lbVs.js","./assets/nunito-cyrillic-wght-normal-DJDsJNs-.woff2","./assets/pt-BxRFix3_.js","./assets/pt-CUjWqeyE.js","./assets/righteous-latin-400-normal-DIzXvQUm.woff2","./assets/righteous-latin-ext-400-normal-rbdiPHGJ.woff2","./assets/ru-BED--Suu.js","./assets/ru-sjTx3bMR.js","./assets/russo-one-cyrillic-400-normal-RG7kXXP2.woff2","./assets/start-BRy2YX7F.js","./assets/useTask-Bm9k6lN9.js","./icon-180.png","./icon-192.png","./icon-512.png","./manifest.webmanifest","./wortlisten.txt"];
const ENTRY = ["assets/index-BC72QI-s.css","assets/index-DHCjSZ6q.js"];
// While a release rolls out, the host may still send the old page. Stored with the new files it would stay blank offline, so such a mix is thrown away and tried again later.
const store = async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
  const page = await (await c.match('./', { ignoreVary: true })).text();
  if (ENTRY.every((f) => page.includes(f))) return;
  await caches.delete(CACHE);
  throw new Error('Mixed release');
};
self.addEventListener('install', (e) => { e.waitUntil(store()); });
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
