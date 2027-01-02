// Progress lives in this browser (and, when the page runs on Claude and you are signed in, in your own private record too).
const KEY = 'pq:v1';
const subs = new Set();
const blank = () => ({
  v: 1,
  name: '',
  av: (Math.random() * 8) | 0,
  role: 'student',
  xp: 0,
  days: {},
  lessons: {},
  quiz: {},
  games: {}, // id: { best, plays, wk: { w: week, s: best that week } }, every game 0 to 1,000 points
  gv: 2,
  labs: {},
  badges: {},
  cards: {},
  notes: {},
  ans: {},
  miss: {}, // questions answered wrong and not yet right: when
  daily: null, // the five of the day: { d: the day, s: right ones, g: [1, 0, …] }
  own: [], // questions a tutor has written for Quiz Clash
  set: { sound: true, saver: false, voice: 1, big: false, calm: false, theme: '' },
  pid: '', // a random number for this device, so that a player keeps one row in the leaderboard
  table: {}, // other players: name, picture and best scores
  classes: {},
  reset: 0, // when the learner last started over
  last: '',
});
/* the first version of the games counted points differently: those scores cannot be compared */
const modern = s => (s.gv === 2 ? s : { ...s, gv: 2, games: {}, team: s.team || s.games?.team || 0, won: s.won || s.games?.codeblue?.won || 0 });
let seen = null; // the stored copy as this tab last read or wrote it
export const S = (() => {
  try {
    const s = JSON.parse((seen = localStorage.getItem(KEY)));
    if (s?.v === 1) return Object.assign(blank(), modern(s), { set: Object.assign(blank().set, s.set) });
  } catch {}
  return blank();
})();
let t;
export function save(now) {
  clearTimeout(t);
  t = 0;
  const w = () => {
    refresh();
    S.at = Date.now();
    try {
      const s = JSON.stringify(S);
      localStorage.setItem(KEY, s);
      seen = s;
    } catch {} // a full or a closed store: the progress lives on until the page is closed
    for (const f of subs) f(S);
    cloud?.(S);
  };
  if (now) w();
  else t = setTimeout(w, 120);
}
addEventListener('pagehide', () => t && save(true)); // what was won in the last moment
export const onSave = f => (subs.add(f), () => subs.delete(f));
let cloud = null;
export function linkCloud(fn) {
  cloud = fn;
}
export function mergeCloud(o) {
  if (bring(o)) save();
}
/* progress from another device. A device that is still new takes the picture and the settings along */
function bring(o) {
  const fresh = !S.xp || o?.reset > (S.reset || 0);
  if (!merge(o)) return false;
  if (fresh) {
    for (const k of ['name', 'nick', 'av', 'role']) if (o[k] !== undefined) S[k] = o[k];
    Object.assign(S.set, o.set);
  }
  return true;
}
function merge(o) {
  if (!o || o.v !== 1) return false;
  if ((o.reset || 0) < (S.reset || 0)) return false; // from before the learner started over
  if (o.reset > (S.reset || 0)) {
    clear();
    S.reset = o.reset;
  }
  o = modern(o);
  if ((o.xp || 0) > S.xp) S.xp = o.xp;
  if ((o.cardN || 0) > (S.cardN || 0)) S.cardN = o.cardN;
  for (const [i, v] of Object.entries(o.notes || {})) if (typeof v === 'string' && !S.notes[i]) S.notes[i] = v;
  for (const [i, g] of Object.entries(o.games || {})) {
    const m = (S.games[i] ||= {});
    if (g?.best > (m.best || 0)) m.best = g.best;
    if (g?.plays > (m.plays || 0)) m.plays = g.plays;
    if (g?.wk && (!m.wk || g.wk.w > m.wk.w || (g.wk.w === m.wk.w && g.wk.s > m.wk.s))) m.wk = g.wk;
  }
  for (const k of ['team', 'won']) S[k] ||= o[k];
  if (o.daily && (!S.daily || o.daily.d > S.daily.d)) S.daily = o.daily;
  if (Array.isArray(o.own) && !S.own?.length) S.own = o.own;
  for (const k of ['table', 'classes']) for (const [i, r] of Object.entries(o[k] || {})) if (r && !(S[k][i]?.at >= r.at)) S[k][i] = r;
  for (const k of ['lessons', 'quiz', 'labs', 'badges', 'cards', 'days', 'ans'])
    for (const [i, v] of Object.entries(o[k] || {}))
      if (!(i in S[k]) || (typeof v === 'number' && v > S[k][i]) || v?.best > S[k][i]?.best || (v?.done && !S[k][i]?.done)) S[k][i] = v;
      else if (Array.isArray(v) && Array.isArray(S[k][i])) S[k][i] = [...new Set([...S[k][i], ...v])];
  for (const [i, v] of Object.entries(o.miss || {})) if (v > (S.miss[i] || 0) && !(S.cards[i]?.b > 0)) S.miss[i] = v;
  if (!S.name && o.name) S.name = o.name;
  return true;
}
function clear() {
  const b = blank();
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, b);
}
/* The same page open in two tabs (each link from a chat opens a new one). Before a tab saves, it takes over what the other
   one has changed since: what only the other touched is taken as it is, what both touched is merged. */
const ONE = ['name', 'nick', 'av', 'role', 'set', 'seat', 'pid', 'own', 'daily'],
  MANY = ['lessons', 'quiz', 'games', 'labs', 'badges', 'cards', 'days', 'ans', 'miss', 'notes', 'table', 'classes'],
  alike = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function takeOver(text) {
  let o, was;
  try {
    o = JSON.parse(text);
    was = JSON.parse(seen);
  } catch {}
  seen = text;
  if (o?.v !== 1) return;
  o = modern(o);
  was = was?.v === 1 && (was.reset || 0) === (S.reset || 0) ? modern(was) : null;
  if ((o.reset || 0) !== (S.reset || 0)) {
    if (merge(o)) for (const k of ONE) if (k in o) S[k] = o[k]; // started over in the other tab
    return;
  }
  const d = { ...o };
  for (const k of ONE) if (was ? !alike(o[k], was[k]) && alike(S[k], was[k]) : !S[k]) S[k] = o[k];
  for (const k of MANY) {
    const a = o[k] || {},
      b = was?.[k] || {},
      m = (S[k] ||= {});
    d[k] = {};
    for (const i of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (alike(a[i], b[i])) continue; // the other tab has not touched it
      if (!alike(m[i], b[i])) d[k][i] = a[i];
      else if (i in a) m[i] = a[i];
      else delete m[i];
    }
  }
  if (was) for (const k of ['xp', 'cardN']) S[k] = (S[k] || 0) + Math.max(0, (o[k] || 0) - (was[k] || 0));
  merge(d);
}
export function refresh() {
  try {
    const now = localStorage.getItem(KEY);
    if (now && now !== seen) takeOver(now);
  } catch {}
}
addEventListener('storage', e => e.key === KEY && e.newValue && takeOver(e.newValue));
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function streak() {
  let n = 0;
  const d = new Date();
  if (!S.days[today(d)]) d.setDate(d.getDate() - 1);
  while (S.days[today(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
export const RANKS = [
  [0, 'Zygote'],
  [120, 'Stem cell'],
  [350, 'Neuron'],
  [750, 'Reflex'],
  [1300, 'Pacemaker'],
  [2100, 'Nephron'],
  [3200, 'Alveolus'],
  [4600, 'Cortex'],
  [6500, 'Physiologist'],
  [9000, 'Professor'],
];
export function rank(xp = S.xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const n = RANKS[i + 1];
  return { i, name: RANKS[i][1], next: n?.[1], at: RANKS[i][0], to: n?.[0] ?? xp, p: n ? (xp - RANKS[i][0]) / (n[0] - RANKS[i][0]) : 1 };
}
export function gain(n, why) {
  if (n <= 0) return 0;
  const r0 = rank().i;
  S.xp += n;
  S.days[today()] = (S.days[today()] || 0) + n;
  save();
  dispatchEvent(new CustomEvent('pq:xp', { detail: { n, why, up: rank().i > r0 ? rank().name : null } }));
  check();
  return n;
}
export const once = (bag, id, n, why) => {
  if (S[bag][id]) return 0;
  S[bag][id] = { at: Date.now() };
  return gain(n, why);
};
export const BADGES = {
  first: ['First beat', 'Finish your first lesson', () => Object.values(S.lessons).some(l => l.done)],
  five: ['Warmed up', 'Finish 5 lessons', () => done() >= 5],
  twenty: ['Second wind', 'Finish 20 lessons', () => done() >= 20],
  all: ['Homeostasis', 'Finish every lesson', () => done() >= 56],
  streak3: ['Steady rhythm', 'Learn 3 days in a row', () => streak() >= 3],
  streak7: ['Pacemaker', 'Learn 7 days in a row', () => streak() >= 7],
  quiz: ['Sharp reflexes', 'Score 100% in a module quiz', () => Object.values(S.quiz).some(q => q.best >= 1)],
  lab: ['Lab coat', 'Use 5 labs', () => Object.keys(S.labs).filter(x => !x.includes(':')).length >= 5],
  self: ['Own guinea pig', 'Measure your own body', () => S.labs.self],
  rescue: ['Life saver', 'Send all five patients home in Save the Patient', () => S.won],
  team: ['Good company', 'Play a game with other people', () => S.team],
  star: ['Full marks', 'Earn three stars in a game', () => Object.values(S.games).some(g => g?.best >= 850)],
  tour: ['Grand round', 'Play all nine games', () => Object.values(S.games).filter(g => g?.plays).length >= 9],
  cards: ['Long-term memory', 'Review 50 flashcards', () => (S.cardN || 0) >= 50],
  daily: ['Five of five', 'Get all of Today’s five right', () => S.daily?.s === 5],
  mend: ['Healed', 'Turn 10 weak spots into right answers', () => (S.mendN || 0) >= 10],
};
export const done = () => Object.values(S.lessons).filter(l => l.done).length;
function check() {
  for (const [k, [n, , f]] of Object.entries(BADGES))
    if (!S.badges[k] && f()) {
      S.badges[k] = Date.now();
      save();
      dispatchEvent(new CustomEvent('pq:badge', { detail: n }));
    }
}
export { check as checkBadges };
/* spaced repetition: five boxes, 1, 3, 7, 16 and 35 days */
const GAP = [0, 1, 3, 7, 16, 35];
export const addCards = ids => {
  for (const i of ids) S.cards[i] ||= { b: 0, d: Date.now() };
  save();
};
/* a question answered wrong: it is a weak spot until it is answered right, and comes back as a card in a few minutes */
export function missed(q) {
  (S.miss ||= {})[q.key] = Date.now();
  if (['choice', 'tf', 'num'].includes(q.kind) && !q.part) S.cards[q.key] = { ...S.cards[q.key], b: 0, d: Date.now() + 3e5 };
  save();
}
/* answered right at the first try: no longer a weak spot */
export function mended(key) {
  if (!S.miss?.[key]) return;
  delete S.miss[key];
  S.mendN = (S.mendN || 0) + 1;
  save();
}
export const due = () =>
  Object.entries(S.cards)
    .filter(([, c]) => c.d <= Date.now())
    .map(([i]) => i);
export function gradeCard(id, ok) {
  const c = (S.cards[id] ||= { b: 0 });
  c.b = ok ? Math.min(5, c.b + 1) : 0;
  c.d = Date.now() + (ok ? GAP[c.b] * 864e5 : 6e4);
  if (ok) mended(id);
  else (S.miss ||= {})[id] = Date.now();
  S.cardN = (S.cardN || 0) + 1;
  save();
}
export function exportData() {
  return JSON.stringify({ ...S, set: { ...S.set, relay: undefined } }); // the key of a relay does not leave this device
}
export function importData(t) {
  const o = JSON.parse(t);
  if (o?.v !== 1) throw new Error('This is not a progress file');
  bring({ ...o, reset: S.reset }); // a backup counts, also after starting over
  if (o.name) S.name = o.name;
  if (o.pid) S.pid = o.pid;
  delete S.table[S.pid];
  save(true);
}
export function resetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  clear();
  S.reset = Date.now();
  save(true);
}
