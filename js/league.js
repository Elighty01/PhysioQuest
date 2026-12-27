// The leaderboard. Every game gives 0 to 1,000 points, so games can be compared and added up:
// a player's total is the best of each game. There is no server on an ordinary website. Scores travel when people
// share a room (each phone keeps what it has seen) or when somebody opens a link with a score in it.
import { S, save, refresh } from './store.js';
import { GAMES } from './games/index.js';
import { clamp } from './ui.js';

export const MAX = 1000;
export const stars = s => (s >= 850 ? 3 : s >= 650 ? 2 : s >= 400 ? 1 : 0);
/* the week, from Monday: 2026-52 */
export const week = (d = new Date()) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return `${t.getUTCFullYear()}-${String(Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`;
};
let account = ''; // on Claude: who is signed in, so that one person is one row
export const setAccount = id => (account = id || '');
export const me = () => {
  if (account) return account;
  if (!S.pid) refresh(); // perhaps another tab has one already
  if (!S.pid) {
    S.pid = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => (x % 36).toString(36)).join('');
    save();
  }
  return S.pid;
};
const num = v => clamp(Math.round(+v) || 0, 0, MAX),
  only = o => Object.fromEntries(Object.keys(GAMES).flatMap(i => (num(o?.[i]) ? [[i, num(o[i])]] : [])));
/* what others may see of me */
export function record() {
  const w = week(),
    g = {},
    k = {};
  for (const [i, x] of Object.entries(S.games)) {
    if (x?.best) g[i] = x.best;
    if (x?.wk?.w === w) k[i] = x.wk.s;
  }
  return { n: (S.name || 'Guest').slice(0, 24), a: S.av, g: only(g), w, k: only(k) };
}
/* a finished game: true when it is a new best */
export function played(id, score) {
  const g = (S.games[id] ||= {}),
    s = num(score),
    w = week(),
    best = s > (g.best || 0);
  g.plays = (g.plays || 0) + 1;
  if (best) g.best = s;
  if (g.wk?.w !== w || s > g.wk.s) g.wk = { w, s };
  save();
  return best;
}
/* what I know of others. A week that has not come yet (a phone with a wrong date) would freeze a row, so it does not count */
const clean = r => ({
  n: String(r?.n || 'Guest').slice(0, 24),
  a: Math.abs(Math.trunc(+r?.a)) % 8 || 0,
  g: only(r?.g),
  w: /^\d{4}-\d\d$/.test(r?.w) && r.w <= week(new Date(Date.now() + 864e5)) ? r.w : '',
  k: only(r?.k),
});
const better = (a, b) => {
  const o = { ...a };
  for (const i in b) if (!(o[i] >= b[i])) o[i] = b[i];
  return o;
};
export function meet(id, rec, code) {
  id = String(id || '').slice(0, 64);
  if (!id || id === me() || !rec) return false;
  const T = (S.table ||= {}),
    r = clean(rec),
    o = Object.hasOwn(T, id) ? T[id] : null,
    n = {
      n: r.n,
      a: r.a,
      g: better(o?.g, r.g),
      w: r.w > (o?.w || '') ? r.w : o?.w || r.w,
      k: !o || r.w > o.w ? r.k : r.w === o.w ? better(o.k, r.k) : o.k,
      c: [...new Set([...(o?.c || []), ...(code ? [code] : [])])].slice(-6),
      at: o?.at,
    };
  if (o && JSON.stringify({ ...o, at: 0 }) === JSON.stringify({ ...n, at: 0 })) return false;
  n.at = Date.now();
  T[id] = n;
  const ids = Object.keys(T);
  if (ids.length > 400) delete T[ids.sort((a, b) => T[a].at - T[b].at)[0]];
  save();
  return true;
}
export const forget = id => {
  if (id) delete S.table?.[id];
  else S.table = {};
  save();
};
/* on Claude: the rows of the table that everyone on the page shares */
let shared = [];
export const setShared = l => (shared = Array.isArray(l) ? l : []);
/* classes I have been in, newest first */
export function classes() {
  return Object.entries(S.classes || {})
    .map(([code, c]) => ({ code, ...c }))
    .sort((a, b) => b.at - a.at);
}
export function keepClass(code, o) {
  const C = (S.classes ||= {});
  C[code] = { ...C[code], ...o, at: Date.now() };
  for (const c of classes().slice(8)) delete C[c.code];
  save();
}
/* points won in this room: kept, so that a dropped connection or a reload costs nothing */
export const seat = code => (S.seat?.c === code && Date.now() - S.seat.at < 432e5 ? { tt: S.seat.tt, tn: S.seat.tn } : { tt: 0, tn: 0 });
/* have I finished this round already? Then it does not count twice */
export const counted = (code, round) => !!round && S.seat?.c === code && S.seat.r === round;
export function win(code, score, round) {
  const s = seat(code);
  if (counted(code, round)) return s;
  S.seat = { c: code, tt: s.tt + num(score), tn: s.tn + 1, at: Date.now(), r: round };
  save();
  return { tt: S.seat.tt, tn: S.seat.tn };
}
const total = g => Object.values(g).reduce((a, b) => a + b, 0);
const place = l => {
  l.sort((a, b) => b.s - a.s || a.n.localeCompare(b.n));
  l.forEach((x, i) => (x.i = i && l[i - 1].s === x.s ? l[i - 1].i : i + 1));
  return l;
};
/* the table: span 'all' or 'week'; one game or all together; one class or everybody */
export function table({ span = 'all', game = '', code = '' } = {}) {
  const w = week(),
    all = new Map(Object.entries(S.table || {}));
  for (const [id, x] of shared) {
    if (id === me()) continue;
    const o = all.get(id),
      r = clean(x);
    all.set(id, o ? { ...o, ...r, g: better(o.g, r.g), ...(o.w > r.w ? { w: o.w, k: o.k } : o.w === r.w ? { k: better(o.k, r.k) } : {}) } : r);
  }
  const rows = [[me(), record(), true], ...[...all].map(([id, r]) => [id, r, false])]
    .filter(([, r, mine]) => mine || !code || r.c?.includes(code))
    .map(([id, r, mine]) => {
      const g = span === 'week' ? (r.w === w ? r.k : {}) : r.g;
      return { id, n: r.n, a: r.a, me: mine, g, s: game ? g[game] || 0 : total(g) };
    });
  return place(rows.filter(x => x.s || x.me));
}
/* the live table of a room, with those who have left since */
export function roomTable(R) {
  const l = R.list().map(p => ({
      id: p.p.id || p.id,
      n: String(p.p.n || 'Guest').slice(0, 24),
      a: p.p.a,
      me: p.me,
      s: Math.max(0, +p.p.tt || 0),
      tn: +p.p.tn || 0,
    })),
    here = new Set(l.map(x => x.id));
  for (const [id, x] of R.left || []) if (!here.has(id) && x.s) l.push({ ...x, id, gone: true });
  return place(l);
}
/* join a room: learn everybody's record, and let the host hand on the class table */
export function attend(R) {
  R.left = new Map();
  let sent = 0,
    timer = 0;
  const share = () => {
    timer = 0;
    if (!R.isHost || R.over) return;
    sent = Date.now();
    const l = Object.entries(S.table || {})
      .filter(([, r]) => r.c?.includes(R.code))
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, 60)
      .map(([id, { n, a, g, w, k }]) => [id, { n, a, g, w, k }]);
    if (l.length) R.send('lg', { l });
  };
  R.on('lg', (d, from) => {
    if (from !== R.host?.id) return; // only the host hands on the table of the class
    if (Array.isArray(d?.l)) for (const x of d.l.slice(0, 80)) if (Array.isArray(x)) meet(x[0], x[1], R.code);
  });
  const known = new Set();
  R.onPeople(l => {
    let fresh = false;
    for (const p of l) {
      const id = p.p.id;
      if (!id) continue;
      if (!p.me) {
        meet(id, { ...p.p.rec, n: p.p.n, a: p.p.a }, R.code);
        R.left.set(id, { n: String(p.p.n || 'Guest').slice(0, 24), a: p.p.a, s: Math.max(0, +p.p.tt || 0), tn: +p.p.tn || 0 });
      }
      if (!known.has(id)) {
        known.add(id);
        fresh = true;
      }
    }
    if (l.length > 1) {
      const c = S.classes?.[R.code],
        nm = String(R.host?.p.s?.cn || '').slice(0, 30);
      if (!c || c.mine !== (c.mine || R.isHost) || (nm && nm !== c.n)) keepClass(R.code, { ...(nm ? { n: nm } : {}), mine: c?.mine || R.isHost });
    }
    if (fresh && R.isHost && !timer) timer = setTimeout(share, Math.max(1500, 9000 - (Date.now() - sent)));
  });
}
/* links */
export const pack = o =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
export const unpack = t => {
  try {
    const s = String(t).match(/^[\w-]*/)[0]; // a full stop or a bracket after the link does not belong to it
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    return o && typeof o === 'object' ? o : null;
  } catch {
    return null;
  }
};
const here = () => location.href.split('#')[0];
export const challengeLink = (g, seed, score, opt) => {
  const { n, a } = record();
  return `${here()}#c-${pack({ g, s: seed, p: num(score), n, a, i: me(), ...(opt ? { o: opt } : {}) })}`;
};
export const scoresLink = () => `${here()}#t-${pack({ i: me(), ...record() })}`;
export const challenge = t => {
  const o = unpack(t);
  if (!o || !Object.hasOwn(GAMES, o.g)) return null;
  const { n, a } = clean(o);
  return {
    n,
    a,
    g: o.g,
    seed: Math.trunc(+o.s) || 1,
    p: num(o.p),
    i: String(o.i || ''),
    opt: typeof o.o === 'string' ? o.o.slice(0, 60) : '',
    rec: { n, a, g: { [o.g]: num(o.p) } },
  };
};
