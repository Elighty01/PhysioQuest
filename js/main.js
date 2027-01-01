// Shell: header, dock and a hash router (#learn, #m-heart, #l-heart-chambers, #lab-ap, #g-route …)
import { h, $, icon, toast, face, btn, closeSheets } from './ui.js';
import { S, save, rank, streak, linkCloud, mergeCloud } from './store.js';
import { stage } from './stage.js';
import { net, caps, uid } from './net.js';
import { attend, setAccount, me, counted } from './league.js';
import { MOVED } from './games/index.js';
import * as snd from './sound.js';
import { reader } from './tutor.js';
import { look } from './look.js';
const TABS = [
  ['body', 'Body', 'body'],
  ['learn', 'Learn', 'learn'],
  ['labs', 'Labs', 'labs'],
  ['play', 'Play', 'play'],
  ['class', 'Class', 'class'],
];
const V = {
  body: () => import('./views/body.js'),
  learn: () => import('./views/learn.js'),
  m: () => import('./views/learn.js'),
  l: () => import('./views/lesson.js'),
  q: () => import('./views/quiz.js'),
  s: () => import('./views/learn.js'),
  labs: () => import('./views/labs.js'),
  lab: () => import('./views/labs.js'),
  play: () => import('./views/play.js'),
  g: () => import('./views/play.js'),
  c: () => import('./views/play.js'), // a challenge: a game with a score to beat
  ranks: () => import('./views/ranks.js'),
  t: () => import('./views/ranks.js'), // somebody’s scores, sent as a link
  class: () => import('./views/class.js'),
  me: () => import('./views/me.js'),
  cards: () => import('./views/me.js'),
  about: () => import('./views/me.js'),
  find: () => import('./find.js').then(m => ({ view: m.findPage })),
  words: () => import('./words.js').then(m => ({ view: m.wordsPage })),
  stories: () => import('./tales.js').then(m => ({ view: m.storiesPage })),
  examples: () => import('./tales.js').then(m => ({ view: m.examplesPage })),
  know: () => import('./views/know.js'),
  daily: () => import('./views/daily.js'),
  weak: () => import('./views/daily.js'),
  faceoff: () => import('./views/faceoff.js'),
};
/* pages without a tab of their own: which tab lights up */
const UNDER = {
  cards: 'me',
  about: 'me',
  ranks: 'play',
  faceoff: 'play',
  find: 'learn',
  words: 'learn',
  stories: 'learn',
  examples: 'learn',
  know: 'learn',
  daily: 'learn',
  weak: 'learn',
};
export function parseHash(x = location.hash.slice(1) || 'body') {
  try {
    x = decodeURIComponent(x);
  } catch {} // a damaged link
  x = x.replace(/[^\w-]+$/, ''); // a full stop or a bracket that a chat has taken into the link
  const room = x.match(/^r-([a-z0-9]{3,6})$/i); // an invitation to a room
  if (room) return { v: 'class', code: room[1].toUpperCase(), tab: 'class' };
  const m = x.match(/^(lab|m|l|q|s|g|c|t)-(.+)$/);
  if (!m) return Object.hasOwn(V, x) && x.length > 1 && x !== 'lab' ? { v: x, tab: UNDER[x] || x } : { v: 'body', tab: 'body' };
  const [, k, r] = m;
  if (k === 'l') {
    const i = r.indexOf('-');
    return { v: 'l', mod: r.slice(0, i), id: r.slice(i + 1), tab: 'learn' };
  }
  return { v: k, id: k === 'g' ? MOVED[r] || r : r, tab: k === 'lab' ? 'labs' : ['g', 'c', 't'].includes(k) ? 'play' : 'learn' };
}
export const go = to => {
  if (location.hash === '#' + to) route();
  else location.hash = to;
};
let cur = null,
  tok = 0;
async function route() {
  const r = parseHash(),
    my = ++tok;
  mark(r.tab);
  reader.stop();
  closeSheets();
  const main = $('#main'),
    slow = setTimeout(() => my === tok && document.body.classList.add('going'), 180);
  try {
    const M = await V[r.v]();
    if (my !== tok) return;
    const p = await M.view(r);
    if (my !== tok) {
      p.cleanup?.();
      return;
    }
    cur?.cleanup?.();
    cur = p;
    document.body.dataset.view = r.v;
    main.replaceChildren(p.node);
    main.className = p.cls || '';
    document.title = (p.title ? p.title + ' · ' : '') + 'PhysioQuest';
    if (!r.keep) scrollTo(0, 0);
    p.mounted?.();
    if (cur !== null && route.n++) main.focus({ preventScroll: true });
    if (!['c', 't'].includes(r.v)) S.last = r.code ? '#class' : location.hash;
    route.bad = 0;
    save();
  } catch (e) {
    if (!e?.missing) console.error(e);
    if (my !== tok) return;
    cur?.cleanup?.();
    cur = null;
    main.className = '';
    main.replaceChildren(
      e?.missing
        ? h(
            'section.pad.stack',
            h('h1', 'There is no such page'),
            h('p', 'The link may be old or incomplete. Everything in the course is on the Learn page.'),
            h('a.btn.red', { href: '#learn' }, 'Go to Learn'),
          )
        : h(
            'section.pad.stack',
            h('h1', 'This page did not load'),
            h('p', 'Check your connection, then try again.'),
            // a script that failed once stays failed until the page is opened afresh
            btn('Try again', () => (route.bad++ ? location.reload() : route()), { icon: 'reset' }),
          ),
    );
  } finally {
    clearTimeout(slow);
    if (my === tok) document.body.classList.remove('going');
  }
}
route.n = route.bad = 0;
function mark(tab) {
  for (const a of document.querySelectorAll('[data-tab]')) a.toggleAttribute('aria-current', a.dataset.tab === tab);
}
function shell() {
  const mk = () => TABS.map(([id, n, ic]) => h('a', { href: '#' + id, 'data-tab': id }, icon(ic, 24), h('span', n)));
  $('#nav').replaceChildren(...mk());
  $('#dock').replaceChildren(...mk());
  head();
}
let hk = '';
export function head() {
  const r = rank(),
    st = streak(),
    room = net.room,
    k = [S.xp, S.av, st, room?.code, room?.list().length].join();
  if (k === hk) return;
  hk = k;
  $('#top-r').replaceChildren(
    ...[
      room && h('a.live', { href: '#class', 'aria-label': `Room ${room.code}, ${room.list().length} here` }, h('i'), room.code),
      h('a.icon', { href: '#find', 'aria-label': 'Search' }, icon('look', 24)),
      st > 0 && h('span.streak', { title: `${st} day streak` }, icon('flame', 18), String(st)),
      h('a.xp', { href: '#me', 'aria-label': `${S.xp} XP, your rank is ${r.name}` }, face({ a: S.av }, 30), h('span', S.xp + ' XP')),
    ].filter(Boolean),
  );
}
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 30), { passive: true });
addEventListener('hashchange', route);
addEventListener('pq:xp', e => {
  head();
  const { n, why, up } = e.detail;
  toast(up ? `New rank: ${up}` : `+${n} XP${why ? '  ' + why : ''}`, up ? 'up' : 'xp');
  if (up) snd.win();
});
addEventListener('pq:badge', e => {
  toast(`Badge earned: ${e.detail}`, 'up');
  snd.win();
});
net.onChange(head);
let started = 0,
  un = null;
net.onChange(R => {
  un?.();
  un = null;
  if (R?.kind === 'peer') import('./callui.js').catch(() => {}); // the bar of the call, on every page
  if (!R) {
    toast(
      net.why === 'left'
        ? 'You left the room'
        : net.why === 'out'
          ? 'The host has removed you from the room'
          : net.why === 'shut'
            ? 'The host has closed the door of this room. Ask them to open it for you.'
            : 'The connection to the room was lost. Your points are kept: join again with the same code.',
    );
    return;
  }
  attend(R);
  R.on('zero', (d, from) => {
    if (from !== R.host?.id) return; // only the host starts the count again
    S.seat = null;
    R.left?.clear();
    R.set({ tt: 0, tn: 0 });
    save();
  });
  un = R.onPeople(() => {
    head();
    const st = R.host?.p.s;
    if (st?.m === 'podium' && st.r !== started) {
      started = st.r;
      if (location.hash !== '#ranks') location.hash = 'ranks';
    }
    if (!st || R.isHost) return;
    if (st.m === 'read' && st.r !== started && /^[a-z]+\/[a-z-]+$/.test(st.l)) {
      started = st.r;
      const to = 'l-' + st.l.replace('/', '-');
      if (location.hash !== '#' + to) {
        toast(`${R.host.p.n || 'The host'} opens a lesson for everyone`);
        location.hash = to;
      }
    }
    if (st.m === 'game' && !st.fin && st.r !== started && /^[a-z]{3,12}$/.test(st.g)) {
      started = st.r;
      if (counted(R.code, st.r)) return; // finished before a reload
      if (location.hash !== '#g-' + st.g) {
        toast(`${R.host.p.n || 'The host'} started a game`);
        location.hash = 'g-' + st.g;
      }
    }
  });
});
const heartbeat = k => {
  if (!S.set.beats || document.hidden) return;
  k === 1 ? snd.lub(0.35) : snd.dub(0.25);
};
stage.listeners.beat.push(heartbeat);
document.addEventListener('pointerdown', () => snd.audio(), { once: true });
async function cloud() {
  // a private copy of the progress, kept with the reader's own Claude account
  const db = await caps.db,
    id = await uid();
  if (!db || !id) return;
  const d = db.doc(`data/users/${id}/progress`);
  let t = 0,
    busy = false,
    want = null,
    dead = false,
    linked = false;
  let sent = '';
  const flush = async () => {
    if (busy || dead || !want) return;
    const st = want,
      body = JSON.stringify({ ...st, at: 0, last: '', table: {}, seat: null }); // moving between pages is not worth a write, and others’ scores are not mine to keep
    want = null;
    if (body === sent) return;
    busy = true;
    try {
      await d.set(JSON.parse(body));
      sent = body;
    } catch (e) {
      if (e?.code === 'unavailable' || e?.code === 'resource_exhausted') want ||= st;
      else dead = true;
    }
    busy = false;
    if (want) t = setTimeout(flush, 8000);
  };
  const off = d.onSnapshot(
    s => {
      if (linked || s.metadata?.fromCache) return;
      linked = true;
      if (s.exists) mergeCloud(s.data());
      linkCloud(st => {
        want = st;
        clearTimeout(t);
        t = setTimeout(flush, 4000);
      });
      head();
      queueMicrotask(() => off?.());
    },
    () => {},
  ); // write only after the store has truly answered, so nothing saved elsewhere is overwritten
}
async function profile() {
  if (S.name) return;
  const u = await caps.user;
  try {
    const me = await u?.me?.();
    const id = me?.id || (await uid());
    const p = id && (await u.profiles([id]))[id];
    if (p?.name && !S.name) {
      S.name = p.name.split(' ')[0];
      save();
      head();
    }
  } catch {}
}
// on a website: models and pictures that an older version saved go before the first of them is asked for
const SITE = !window.claude && 'serviceWorker' in navigator && 'caches' in window && location.protocol === 'https:',
  SAVED = 3, // raise this number when you replace a model, a picture, a font or a library
  old = async () => {
    const all = (await caches.keys()).filter(k => k.startsWith('pq-') && k !== `pq-${SAVED}`);
    await Promise.all(all.map(k => caches.delete(k)));
    return all.length;
  };
uid().then(id => {
  if (!id) return;
  setAccount(id);
  net.room?.set({ id: me() });
});
look();
shell();
const dropped = SITE && (await old().catch(() => 0));
route();
cloud();
profile();
// on a website: keep a copy, so the app also opens without internet
if (SITE) {
  const sw = navigator.serviceWorker,
    used = () => [location.href.split('#')[0], ...performance.getEntriesByType('resource').map(x => x.name)],
    keep = () => setTimeout(() => sw.controller?.postMessage({ keep: used() }), 6000);
  sw.addEventListener('controllerchange', keep); // what this visit loaded before the helper took over
  if (dropped) keep(); // the older helper may stay in charge for a while: it saves this version too
  sw.register(`sw.js?v=${SAVED}`).catch(() => {});
}
window.claude?.hot?.snapshot?.(() => ({ hash: location.hash }));
