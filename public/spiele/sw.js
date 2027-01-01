const CACHE = 'reisespiele-e87c261c9c47';
const FILES = ["./","./assets/comfortaa-cyrillic-700-normal-JYapvXIo.woff2","./assets/comfortaa-latin-ext-700-normal-YlgQNnFf.woff2","./assets/de-CWhCk-3H.js","./assets/en-CRLzJCX3.js","./assets/en-DYImqB8Y.js","./assets/es-BVMZYVbG.js","./assets/es-CPllKvmj.js","./assets/figtree-latin-ext-wght-normal-DCwSJGxG.woff2","./assets/figtree-latin-wght-normal-D_ZTVpCC.woff2","./assets/fr-D78oWs5r.js","./assets/fr-yrYrB_-4.js","./assets/fredoka-latin-600-normal-BEd2Q0bz.woff2","./assets/hu-8iMfKcxZ.js","./assets/hu-C046MzW4.js","./assets/index-2dODMALC.js","./assets/index-NMpP2W8W.css","./assets/module-CRI8lbVs.js","./assets/nunito-cyrillic-wght-normal-DJDsJNs-.woff2","./assets/pt-CUjWqeyE.js","./assets/pt-H3jSUAbG.js","./assets/righteous-latin-400-normal-DIzXvQUm.woff2","./assets/righteous-latin-ext-400-normal-rbdiPHGJ.woff2","./assets/ru-bp3DraCK.js","./assets/ru-sjTx3bMR.js","./assets/russo-one-cyrillic-400-normal-RG7kXXP2.woff2","./assets/start-C7-v8r0-.js","./assets/start-C8_SH-7F.css","./icon-180.png","./icon-192.png","./icon-512.png","./manifest.webmanifest","./wortlisten.txt"];
const ENTRY = ["assets/index-2dODMALC.js","assets/index-NMpP2W8W.css"];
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
// "Your turn" and invitations, see src/online/calls.ts. The words lie on their own shelf, in the language of the app. Phones take the right away if a call shows nothing.
self.addEventListener('push', (e) => { e.waitUntil((async () => {
  let call = {}, words = {};
  try { call = e.data.json(); } catch { /* shown without the table */ }
  try { words = await (await (await caches.open('mochi-calls')).match('./calls.json')).json(); } catch { /* shown without words */ }
  const game = words.games?.[call.game] ?? '', others = Array.isArray(call.others) ? call.others.join(', ') : '';
  const parts = [game, others], by = typeof call.by === 'string' ? call.by : '';
  const title = by ? words.call?.replace('{0}', () => by) : words.turn;
  const body = game && others && words.with ? words.with.replace(/\{([01])\}/g, (_, i) => parts[i]) : game;
  await self.registration.showNotification(title ?? 'Mochi Games', { body, icon: './icon-192.png', data: by ? '#einladung' : '#tisch=' + call.trip + '.' + call.table, ...(call.table && { tag: call.table, renotify: true }) });
})()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' }))[0];
    if (!open) return self.clients.openWindow('./' + e.notification.data);
    await open.focus();
    open.postMessage({ call: e.notification.data });
  })());
});
