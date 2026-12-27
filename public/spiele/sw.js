const CACHE = 'reisespiele-64d83486f87c';
const FILES = ["./","./assets/de-CWhCk-3H.js","./assets/en-BcIOuEA3.js","./assets/en-DYImqB8Y.js","./assets/es-BVMZYVbG.js","./assets/es-DmYJcoWf.js","./assets/figtree-latin-ext-wght-normal-DCwSJGxG.woff2","./assets/figtree-latin-wght-normal-D_ZTVpCC.woff2","./assets/fr-C4AiFi7y.js","./assets/fr-D78oWs5r.js","./assets/hu-C046MzW4.js","./assets/hu-CGzknEHE.js","./assets/index-B4u9lylP.js","./assets/index-B_D3dOsF.css","./assets/nunito-cyrillic-wght-normal-DJDsJNs-.woff2","./assets/pt-C7Ivf0Um.js","./assets/pt-CUjWqeyE.js","./assets/righteous-latin-400-normal-DIzXvQUm.woff2","./assets/righteous-latin-ext-400-normal-rbdiPHGJ.woff2","./assets/ru-DNmLneFW.js","./assets/ru-sjTx3bMR.js","./assets/russo-one-cyrillic-400-normal-RG7kXXP2.woff2","./assets/start-qreoTXNd.js","./icon-180.png","./icon-192.png","./icon-512.png","./manifest.webmanifest","./wortlisten.txt"];
const ENTRY = ["assets/index-B4u9lylP.js","assets/index-B_D3dOsF.css"];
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
