const CACHE = 'reisespiele-9b9d51975d52';
const FILES = ["./","./assets/comfortaa-cyrillic-700-normal-JYapvXIo.woff2","./assets/comfortaa-latin-ext-700-normal-YlgQNnFf.woff2","./assets/de-CWhCk-3H.js","./assets/en-BMZaLZBA.js","./assets/en-DYImqB8Y.js","./assets/es-BVMZYVbG.js","./assets/es-uw0RByZW.js","./assets/figtree-latin-ext-wght-normal-DCwSJGxG.woff2","./assets/figtree-latin-wght-normal-D_ZTVpCC.woff2","./assets/fr-BxgbwNDn.js","./assets/fr-D78oWs5r.js","./assets/fredoka-latin-600-normal-BEd2Q0bz.woff2","./assets/hu-C046MzW4.js","./assets/hu-eSNijQWC.js","./assets/index-B1xABFbt.css","./assets/index-CaQ6su16.js","./assets/module-CRI8lbVs.js","./assets/nunito-cyrillic-wght-normal-DJDsJNs-.woff2","./assets/pt-CUjWqeyE.js","./assets/pt-DDL4ZiUU.js","./assets/righteous-latin-400-normal-DIzXvQUm.woff2","./assets/righteous-latin-ext-400-normal-rbdiPHGJ.woff2","./assets/ru-Bd5UZxNf.js","./assets/ru-sjTx3bMR.js","./assets/russo-one-cyrillic-400-normal-RG7kXXP2.woff2","./assets/start-BaMjCQjr.js","./assets/start-cqTy2NvF.css","./badge-96.png","./manifest.webmanifest","./mochi-180.png","./mochi-192.png","./mochi-512.png","./wortlisten.txt"];
const ENTRY = ["assets/index-B1xABFbt.css","assets/index-CaQ6su16.js"];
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
  const text = (x) => (typeof x === 'string' ? x : ''), list = (x) => (Array.isArray(x) ? x : []);
  const fill = (t, ...values) => text(t).replace(/\{(\d)\}/g, (_, i) => values[i] ?? '');
  const game = text(words.games?.[call.game]), by = text(call.by), from = text(call.from) || text(words.bots?.[call.bot]), others = list(call.others).join(', ');
  // What the app of this phone has no words for yet is left out.
  const news = list(call.news).map(([key, ...values]) => fill(words.news?.[key], ...values)).filter(Boolean).join('. ');
  const did = !from ? news : call.fresh ? fill(words.fresh, from) : news ? from + ': ' + news : fill(words.moved, from);
  // With only two at the table, the name is already there.
  const company = others && (by || !from || list(call.others).length > 1) ? fill(words.company, others) : '';
  const title = [by ? fill(words.call, by) : text(words.turn), game].filter(Boolean).join(': ') || 'Mochi Games';
  const body = (by ? [company, text(words.tap)] : [did, company]).filter(Boolean).join('\n');
  await self.registration.showNotification(title, { body, icon: './mochi-192.png', badge: './badge-96.png', data: by ? '#einladung' : '#tisch=' + call.trip + '.' + call.table, ...(call.table && { tag: call.table, renotify: true }) });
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
