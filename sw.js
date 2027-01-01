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

/* "Keep the whole course here" on the Me page. files.json lists every file with its size; what is missing is fetched four at a time.
   Every page hears how far it is. have and of count files, left and mb are megabytes */
let busy = false;
const tell = pack => self.clients.matchAll().then(l => l.forEach(c => c.postMessage({ pack })));
const mb = n => Math.max(1, Math.round(n / 1048576));
async function whole(get) {
  const c = await caches.open(V),
    at = HERE + 'files.json',
    res = await fetch(at, { cache: 'no-cache' }).catch(() => null);
  if (res?.ok) await c.put(at, res.clone()).catch(() => {});
  const list = (await (res?.ok ? res : await c.match(at))?.json().catch(() => null))?.files;
  if (!list) return tell({ error: 1, have: 0, of: 1 });
  const here = new Set((await c.keys()).map(r => r.url.split('?')[0])),
    todo = list.filter(([f]) => !here.has(HERE + f)),
    total = list.reduce((a, x) => a + x[1], 0);
  let left = todo.reduce((a, x) => a + x[1], 0),
    n = todo.length,
    bad = false;
  const news = more => tell({ have: list.length - n, of: list.length, left: mb(left), mb: mb(total), busy, ...more });
  if (!get || busy) return news();
  busy = true;
  await news();
  const next = async () => {
    for (let x; !bad && (x = todo.shift());) {
      const res = await fetch(HERE + x[0]).catch(() => null);
      if (
        res?.status !== 200 ||
        !(await c.put(HERE + x[0], res).then(
          () => true,
          () => false,
        ))
      ) {
        bad = true;
        break;
      }
      left -= x[1];
      n--;
      news();
    }
  };
  await Promise.all([next(), next(), next(), next()]);
  busy = false;
  await news(bad ? { error: 1 } : { done: 1 });
}

// the first visit loads before this file is in charge, so the page sends the list of what it used
self.addEventListener('message', e => {
  if (e.data?.all || e.data?.check) return e.waitUntil(whole(!!e.data.all));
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
