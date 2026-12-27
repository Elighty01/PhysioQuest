// Lets the website open without internet after the first visit.
// Models, pictures, fonts and libraries come from the saved copy first: raise SAVED in js/main.js when you replace one of them.
// Everything else (pages, code, lessons) comes from the network first, so your edits show at once.
const V = `pq-${new URL(self.location).searchParams.get('v') || 3}`,
  BIG = /\/(models|plates|art|fonts|vendor)\//,
  HERE = new URL('./', self.location).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(all => Promise.all(all.filter(k => k.startsWith('pq-') && k !== V).map(k => caches.delete(k)))) // other sites may share this address: leave theirs alone
      .then(() => self.clients.claim()),
  ),
);

const saved = r => caches.open(V).then(c => c.match(r, { ignoreSearch: true }));
const keep = (r, res) => {
  if (res.status !== 200) return;
  const copy = res.clone();
  return caches
    .open(V)
    .then(c => c.put(r, copy))
    .catch(() => {});
};

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(HERE)) return;
  const big = BIG.test(r.url);
  const load = () =>
    // ask the server each time whether a page or a script has changed: a mix of old and new files would not run
    (big ? fetch(r) : fetch(r, { cache: 'no-cache' })).then(res => {
      e.waitUntil(Promise.resolve(keep(r, res)));
      return res;
    });
  const offline = async () => (await saved(r)) || (r.mode === 'navigate' && (await saved(HERE))) || Response.error();
  e.respondWith(big ? saved(r).then(hit => hit || load()) : load().catch(offline));
});

// the first visit loads before this file is in charge, so the page sends the list of what it used
self.addEventListener('message', e => {
  const list = (Array.isArray(e.data?.keep) ? e.data.keep : []).filter(u => typeof u === 'string' && u.startsWith(HERE));
  e.waitUntil(
    caches.open(V).then(c =>
      Promise.all(
        [...new Set(list)].map(async u => {
          if (await c.match(u)) return;
          const res = await fetch(u).catch(() => null);
          if (res?.status === 200) await c.put(u, res).catch(() => {});
        }),
      ),
    ),
  );
});
