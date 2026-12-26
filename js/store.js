// Progress lives in this browser (and, when the page runs on Claude and you are signed in, in your own private record too).
const KEY = 'pq:v1';
let mem = null;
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
  games: {},
  labs: {},
  badges: {},
  cards: {},
  notes: {},
  ans: {},
  set: { sound: true, saver: false, voice: 1 },
  last: '',
});
export const S = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s?.v === 1) return Object.assign(blank(), s, { set: Object.assign(blank().set, s.set) });
  } catch {}
  return blank();
})();
let t;
export function save(now) {
  clearTimeout(t);
  const w = () => {
    S.at = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch {
      mem = S;
    }
    for (const f of subs) f(S);
    cloud?.(S);
  };
  if (now) w();
  else t = setTimeout(w, 120);
}
export const onSave = f => (subs.add(f), () => subs.delete(f));
let cloud = null;
export function linkCloud(fn) {
  cloud = fn;
}
export function mergeCloud(o) {
  if (merge(o)) save();
}
function merge(o) {
  if (!o || o.v !== 1) return false;
  if ((o.xp || 0) > S.xp) S.xp = o.xp;
  if ((o.cardN || 0) > (S.cardN || 0)) S.cardN = o.cardN;
  for (const [i, v] of Object.entries(o.notes || {})) if (typeof v === 'string' && !S.notes[i]) S.notes[i] = v;
  for (const k of ['lessons', 'quiz', 'games', 'labs', 'badges', 'cards', 'days', 'ans'])
    for (const [i, v] of Object.entries(o[k] || {}))
      if (!(i in S[k]) || (typeof v === 'number' && v > S[k][i]) || v?.best > S[k][i]?.best) S[k][i] = v;
  if (!S.name && o.name) S.name = o.name;
  return true;
}
function clear() {
  const b = blank();
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, b);
}
// the same page open in two tabs: take over what the other one has just stored, so neither overwrites the other
addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  try {
    const o = JSON.parse(e.newValue);
    if (o?.v === 1 && !o.xp && !Object.keys(o.lessons || {}).length) clear(); // started over in the other tab
    merge(o);
  } catch {}
});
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
  rescue: ['Life saver', 'Keep the patient alive in Code Blue', () => S.games.codeblue?.won],
  team: ['Good company', 'Play a game with other people', () => S.games.team],
  cards: ['Long-term memory', 'Review 50 flashcards', () => (S.cardN || 0) >= 50],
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
export const due = () =>
  Object.entries(S.cards)
    .filter(([, c]) => c.d <= Date.now())
    .map(([i]) => i);
export function gradeCard(id, ok) {
  const c = (S.cards[id] ||= { b: 0 });
  c.b = ok ? Math.min(5, c.b + 1) : 0;
  c.d = Date.now() + (ok ? GAP[c.b] * 864e5 : 6e4);
  S.cardN = (S.cardN || 0) + 1;
  save();
}
export function exportData() {
  return JSON.stringify(S);
}
export function importData(t) {
  const o = JSON.parse(t);
  if (o?.v !== 1) throw new Error('This is not a progress file');
  mergeCloud(o);
  if (o.name) S.name = o.name;
  save(true);
}
export function resetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  clear();
  save(true);
}
